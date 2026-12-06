using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace SageantWebApi.Integrations.Shopify
{
    // a Shopify problem with a message that is safe to show; BadCredentials = Shopify refused the keys
    public class ShopifyException(string message, bool badCredentials) : Exception(message)
    {
        public bool BadCredentials { get; } = badCredentials;
    }

    // talks to Shopify: gets access tokens (cached per org) and reads orders
    public class ShopifyClient(IHttpClientFactory httpFactory, ILogger<ShopifyClient> logger)
    {
        private const string ReachError = "Couldn't reach Shopify. Please try again in a moment.";
        private const string KeysError = "Shopify did not accept these details. Check the store address, client ID and client secret.";

        // one cached token per org, and one lock per org so two calls don't both ask Shopify
        private readonly ConcurrentDictionary<long, CachedToken> _tokens = new();
        private readonly ConcurrentDictionary<long, SemaphoreSlim> _locks = new();

        private sealed record CachedToken(string Token, string ShopDomain, string ClientId, DateTime RenewAt);

        // asks Shopify for a token; used to test new keys before they are saved
        public async Task TestCredentialsAsync(string shop, string clientId, string secret)
        {
            await RequestTokenAsync(shop, clientId, secret);
        }

        // drops the org's cached token (after connect or disconnect)
        public void Forget(long orgId) => _tokens.TryRemove(orgId, out _);

        // the newest orders of the org's store, as clean objects
        public async Task<List<object>> GetRecentOrdersAsync(long orgId, string shop, string apiVersion, string clientId, string secret, int count = 20)
        {
            var token = await GetTokenAsync(orgId, shop, clientId, secret);
            var res = await PostOrdersQuery(shop, apiVersion, token, count);

            // token no longer valid (keys changed or revoked): get a new one and try once more
            if (res.StatusCode == HttpStatusCode.Unauthorized)
            {
                res.Dispose();
                Forget(orgId);
                token = await GetTokenAsync(orgId, shop, clientId, secret);
                res = await PostOrdersQuery(shop, apiVersion, token, count);
            }

            using (res)
            {
                if (res.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
                {
                    Forget(orgId);
                    logger.LogWarning("Shopify orders refused for {Shop}: {Status}", shop, (int)res.StatusCode);
                    throw new ShopifyException(KeysError, true);
                }
                if (res.StatusCode == HttpStatusCode.TooManyRequests)
                    throw new ShopifyException("Shopify is busy right now. Please try again in a moment.", false);
                if (!res.IsSuccessStatusCode)
                {
                    logger.LogWarning("Shopify orders failed for {Shop}: {Status}", shop, (int)res.StatusCode);
                    throw new ShopifyException(ReachError, false);
                }

                var json = await ReadJson(res, shop);

                // no orders in the reply: show Shopify's first error message
                if (!json.TryGetProperty("data", out var data) || data.ValueKind != JsonValueKind.Object
                    || !data.TryGetProperty("orders", out var orders) || orders.ValueKind != JsonValueKind.Object)
                {
                    var first = FirstError(json);
                    logger.LogWarning("Shopify orders query failed for {Shop}: {Error}", shop, first);
                    throw new ShopifyException(first is null ? ReachError : $"Shopify refused the request: {first}", false);
                }

                // orders came back but some fields were refused (often the customer name): keep going
                if (json.TryGetProperty("errors", out _))
                    logger.LogInformation("Shopify orders partly refused for {Shop}: {Error}", shop, FirstError(json));

                return orders.GetProperty("nodes").EnumerateArray().Select(ToOrder).ToList();
            }
        }

        // cached token if still good, else a new one from Shopify
        private async Task<string> GetTokenAsync(long orgId, string shop, string clientId, string secret)
        {
            if (TryCached(orgId, shop, clientId, out var cached))
                return cached;

            var gate = _locks.GetOrAdd(orgId, _ => new SemaphoreSlim(1, 1));
            await gate.WaitAsync();
            try
            {
                // another call may have fetched it while we waited
                if (TryCached(orgId, shop, clientId, out cached))
                    return cached;

                var (token, seconds) = await RequestTokenAsync(shop, clientId, secret);
                // renew 5 minutes before Shopify's expiry
                _tokens[orgId] = new CachedToken(token, shop, clientId, DateTime.UtcNow.AddSeconds(Math.Max(seconds - 300, 60)));
                return token;
            }
            finally
            {
                gate.Release();
            }
        }

        private bool TryCached(long orgId, string shop, string clientId, out string token)
        {
            token = "";
            if (!_tokens.TryGetValue(orgId, out var c) || c.ShopDomain != shop || c.ClientId != clientId || DateTime.UtcNow >= c.RenewAt)
                return false;
            token = c.Token;
            return true;
        }

        // client credentials grant: POST https://{shop}/admin/oauth/access_token
        private async Task<(string Token, int ExpiresIn)> RequestTokenAsync(string shop, string clientId, string secret)
        {
            HttpResponseMessage res;
            try
            {
                res = await httpFactory.CreateClient("shopify").PostAsync($"https://{shop}/admin/oauth/access_token",
                    new FormUrlEncodedContent(new Dictionary<string, string>
                    {
                        ["grant_type"] = "client_credentials",
                        ["client_id"] = clientId,
                        ["client_secret"] = secret
                    }));
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                logger.LogWarning("Shopify token request could not reach {Shop}: {Error}", shop, ex.Message);
                throw new ShopifyException(ReachError, false);
            }

            using (res)
            {
                // 4xx means wrong store, client id or secret (the body is never logged)
                if ((int)res.StatusCode is >= 400 and < 500)
                {
                    logger.LogWarning("Shopify token refused for {Shop}: {Status}", shop, (int)res.StatusCode);
                    throw new ShopifyException(KeysError, true);
                }
                if (!res.IsSuccessStatusCode)
                {
                    logger.LogWarning("Shopify token failed for {Shop}: {Status}", shop, (int)res.StatusCode);
                    throw new ShopifyException(ReachError, false);
                }

                var json = await ReadJson(res, shop);
                var token = json.TryGetProperty("access_token", out var t) ? t.GetString() : null;
                if (string.IsNullOrEmpty(token))
                {
                    logger.LogWarning("Shopify token reply for {Shop} had no access_token", shop);
                    throw new ShopifyException(KeysError, true);
                }

                // Shopify says how long the token lasts; assume 24 hours if it doesn't
                var seconds = json.TryGetProperty("expires_in", out var e) && e.TryGetInt32(out var s) ? s : 86399;
                return (token, seconds);
            }
        }

        private async Task<HttpResponseMessage> PostOrdersQuery(string shop, string apiVersion, string token, int count)
        {
            var req = new HttpRequestMessage(HttpMethod.Post, $"https://{shop}/admin/api/{apiVersion}/graphql.json")
            {
                Content = JsonContent.Create(new { query = OrdersQuery, variables = new { first = count } })
            };
            req.Headers.Add("X-Shopify-Access-Token", token);

            try
            {
                return await httpFactory.CreateClient("shopify").SendAsync(req);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                logger.LogWarning("Shopify orders request could not reach {Shop}: {Error}", shop, ex.Message);
                throw new ShopifyException(ReachError, false);
            }
        }

        // reads the reply as JSON; anything else counts as "couldn't reach"
        private async Task<JsonElement> ReadJson(HttpResponseMessage res, string shop)
        {
            try
            {
                return await res.Content.ReadFromJsonAsync<JsonElement>();
            }
            catch (Exception ex) when (ex is JsonException or NotSupportedException)
            {
                logger.LogWarning("Shopify reply from {Shop} was not JSON", shop);
                throw new ShopifyException(ReachError, false);
            }
        }

        private static string? FirstError(JsonElement json)
        {
            if (!json.TryGetProperty("errors", out var errors))
                return null;
            if (errors.ValueKind == JsonValueKind.Array && errors.GetArrayLength() > 0)
                return Str(errors[0], "message") ?? errors[0].ToString();
            return errors.ToString();
        }

        // one Shopify order node -> the fields the screen needs
        private static object ToOrder(JsonElement o)
        {
            var money = o.TryGetProperty("totalPriceSet", out var set) && set.ValueKind == JsonValueKind.Object
                && set.TryGetProperty("shopMoney", out var m) ? m : default;
            var customer = o.TryGetProperty("customer", out var c) && c.ValueKind == JsonValueKind.Object ? c : default;
            var items = o.TryGetProperty("lineItems", out var li) && li.ValueKind == JsonValueKind.Object
                ? li.GetProperty("nodes").EnumerateArray().Select(i => (object)new
                {
                    title = Str(i, "title"),
                    sku = Str(i, "sku"),
                    quantity = i.TryGetProperty("quantity", out var q) && q.TryGetInt32(out var n) ? n : 0
                }).ToList()
                : new List<object>();

            return new
            {
                id = Str(o, "id"),
                orderNumber = Str(o, "name"),
                createdAt = Str(o, "createdAt"),
                total = decimal.TryParse(Str(money, "amount"), NumberStyles.Number, CultureInfo.InvariantCulture, out var amount) ? amount : (decimal?)null,
                currency = Str(money, "currencyCode"),
                paymentStatus = Str(o, "displayFinancialStatus"),
                fulfillmentStatus = Str(o, "displayFulfillmentStatus"),
                customerName = Str(customer, "displayName"),
                items
            };
        }

        // a text field, or null when it is missing
        private static string? Str(JsonElement e, string name) =>
            e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind != JsonValueKind.Null ? v.ToString() : null;

        // newest first; customer may come back null if the app can't read customer data
        private const string OrdersQuery = """
            query($first: Int!) {
              orders(first: $first, sortKey: CREATED_AT, reverse: true) {
                nodes {
                  id
                  name
                  createdAt
                  displayFinancialStatus
                  displayFulfillmentStatus
                  totalPriceSet { shopMoney { amount currencyCode } }
                  customer { displayName }
                  lineItems(first: 20) { nodes { title sku quantity } }
                }
              }
            }
            """;
    }
}
