using System.Collections.Concurrent;
using SageantWebApi.Data;

namespace SageantWebApi.Integrations;

// What the Order Agent needs from Shopify. A real client can replace the sample one later.
public interface IShopifyClient
{
    string Mode { get; }                                // "sample" or "live"
    Task<List<ShopifyOrder>> FetchNewOrdersAsync(long orgId);
    Task TagOrdersAsync(long orgId, IEnumerable<long> shopifyOrderIds, string tag);
}

public record ShopifyOrder(long ShopifyOrderId, string OrderNumber, DateTime PlacedAt, ShopifyCustomer Customer, List<ShopifyLine> Lines);
public record ShopifyCustomer(string Name, string? Email, string? Phone);
public record ShopifyLine(string Sku, string Name, int Quantity, decimal UnitPrice);

// Sample mode: makes 3 believable new orders per call from the demo catalogue. No network.
public class SampleShopifyClient : IShopifyClient
{
    // how many batches each organisation has pulled; seeded orders end at #1008
    private readonly ConcurrentDictionary<long, int> _batches = new();

    public string Mode => "sample";

    public Task<List<ShopifyOrder>> FetchNewOrdersAsync(long orgId)
    {
        var batch = _batches.AddOrUpdate(orgId, 1, (_, b) => b + 1) - 1;
        var products = SampleCatalogue.Products;
        var customers = SampleCatalogue.Customers;
        var now = DateTime.UtcNow;
        var orders = new List<ShopifyOrder>();

        for (var i = 0; i < 3; i++)
        {
            var k = batch * 3 + i;
            var number = 1009 + k;
            var c = customers[k % customers.Length];
            var first = products[(k * 3) % products.Length];
            var lines = new List<ShopifyLine> { new(first.Sku, first.Name, 1 + k % 2, first.Price) };
            if (k % 2 == 0)
            {
                var second = products[(k * 5 + 1) % products.Length];
                if (second.Sku != first.Sku)
                    lines.Add(new(second.Sku, second.Name, 1 + k % 3, second.Price));
            }
            orders.Add(new ShopifyOrder(5_500_000_000 + number, $"#{number}", now.AddMinutes(-(3 - i) * 4),
                new ShopifyCustomer(c.Name, c.Email, c.Phone), lines));
        }
        return Task.FromResult(orders);
    }

    // sample mode keeps tags only in Sageant
    public Task TagOrdersAsync(long orgId, IEnumerable<long> shopifyOrderIds, string tag) => Task.CompletedTask;
}
