namespace SageantWebApi.Data;

// Dummy data kept in memory, one copy per organisation. No database tables are used.
// Everything resets when the API restarts. Later each list moves to a real table.
public class SampleStore
{
    private readonly Dictionary<long, SampleOrg> _orgs = new();
    private readonly object _gate = new();

    // the organisation's data; made with demo rows the first time it is asked for
    public SampleOrg For(long orgId)
    {
        lock (_gate)
        {
            if (!_orgs.TryGetValue(orgId, out var org))
            {
                org = SampleOrg.Seed();
                _orgs[orgId] = org;
            }
            return org;
        }
    }
}

// The fixed demo catalogue; the sample Shopify client sells the same SKUs.
public static class SampleCatalogue
{
    public static readonly (string Sku, string Name, decimal Price, int OnHand, int ReorderLevel)[] Products =
    [
        ("LWN-IND-01", "Lawn suit, indigo print", 4500, 12, 5),
        ("LWN-ROS-02", "Lawn suit, rose block print", 4800, 3, 5),
        ("KRT-WHT-03", "Cotton kurta, white", 2900, 20, 6),
        ("KRT-OLV-04", "Cotton kurta, olive", 2900, 0, 6),
        ("DUP-CHF-05", "Chiffon dupatta, sage", 1800, 8, 4),
        ("SHL-WOL-06", "Wool shawl, charcoal", 6500, 2, 3),
        ("TRS-CTN-07", "Cotton trousers, beige", 2200, 15, 5),
        ("KHS-BLK-08", "Khussa, black", 3200, 6, 4),
    ];

    // fake numbers (+92300000xxxx), never real people
    public static readonly (string Name, string? Email, string? Phone, bool OptIn)[] Customers =
    [
        ("Ayesha Khan", "ayesha@example.com", "+923000000101", true),
        ("Bilal Ahmed", "bilal@example.com", "+923000000102", true),
        ("Sana Malik", "sana@example.com", "+923000000103", true),
        ("Usman Tariq", "usman@example.com", "+923000000104", true),
        ("Hira Siddiqui", "hira@example.com", "+923000000105", true),
        ("Fahad Raza", "fahad@example.com", "+923000000106", false),
        ("Mahnoor Ali", "mahnoor@example.com", null, false),
        ("Zain Qureshi", "zain@example.com", "+923000000108", true),
    ];
}

public class SampleOrg
{
    // lock this while reading or changing any list below
    public object Gate { get; } = new();

    public List<SampleProduct> Products { get; } = new();
    public List<SampleCustomer> Customers { get; } = new();
    public List<SampleOrder> Orders { get; } = new();
    public List<SampleMovement> Movements { get; } = new();
    public List<SampleMessage> Messages { get; } = new();
    public List<SampleRun> Runs { get; } = new();

    private long _productId, _customerId, _orderId, _movementId, _messageId, _runId;
    public long NextProductId() => ++_productId;
    public long NextCustomerId() => ++_customerId;
    public long NextOrderId() => ++_orderId;
    public long NextMovementId() => ++_movementId;
    public long NextMessageId() => ++_messageId;
    public long NextRunId() => ++_runId;

    // demo rows: 8 products, 8 customers, 3 older orders and 5 new ones
    public static SampleOrg Seed()
    {
        var org = new SampleOrg();
        var now = DateTime.UtcNow;

        foreach (var p in SampleCatalogue.Products)
            org.Products.Add(new SampleProduct
            {
                ProductId = org.NextProductId(),
                Sku = p.Sku,
                Name = p.Name,
                Price = p.Price,
                OnHand = p.OnHand,
                ReorderLevel = p.ReorderLevel,
                UpdatedAt = now.AddDays(-1)
            });

        foreach (var c in SampleCatalogue.Customers)
            org.Customers.Add(new SampleCustomer
            {
                CustomerId = org.NextCustomerId(),
                FullName = c.Name,
                Email = c.Email,
                Phone = c.Phone,
                WhatsAppOptIn = c.OptIn
            });

        // older orders: two fulfilled, one ready (its stock is reserved)
        org.AddSeedOrder("#1001", 1, "fulfilled", now.AddDays(-3), ("LWN-IND-01", 1), ("DUP-CHF-05", 1));
        org.AddSeedOrder("#1002", 2, "fulfilled", now.AddDays(-2), ("TRS-CTN-07", 2));
        org.AddSeedOrder("#1003", 3, "ready", now.AddDays(-1), ("KRT-WHT-03", 2));
        org.Product("KRT-WHT-03")!.Reserved = 2;

        // new orders waiting for a stock check; #1005, #1007 and #1008 will be short
        org.AddSeedOrder("#1004", 4, "new", now.AddMinutes(-95), ("LWN-IND-01", 2));
        org.AddSeedOrder("#1005", 5, "new", now.AddMinutes(-80), ("KRT-OLV-04", 1), ("TRS-CTN-07", 1));
        org.AddSeedOrder("#1006", 1, "new", now.AddMinutes(-60), ("LWN-ROS-02", 2));
        org.AddSeedOrder("#1007", 8, "new", now.AddMinutes(-42), ("SHL-WOL-06", 3));
        org.AddSeedOrder("#1008", 2, "new", now.AddMinutes(-20), ("LWN-ROS-02", 2), ("KHS-BLK-08", 1));

        return org;
    }

    public SampleProduct? Product(string sku) =>
        Products.FirstOrDefault(p => string.Equals(p.Sku, sku, StringComparison.OrdinalIgnoreCase));

    private void AddSeedOrder(string number, long customerId, string status, DateTime placedAt, params (string Sku, int Qty)[] lines)
    {
        var order = new SampleOrder
        {
            OrderId = NextOrderId(),
            OrderNumber = number,
            ShopifyOrderId = 5_500_000_000 + long.Parse(number.TrimStart('#')),
            Source = "sample",
            Status = status,
            CustomerId = customerId,
            PlacedAt = placedAt,
            CheckedAt = status == "new" ? null : placedAt.AddMinutes(5)
        };
        foreach (var (sku, qty) in lines)
        {
            var p = Product(sku)!;
            order.Items.Add(new SampleOrderItem { ProductId = p.ProductId, Sku = p.Sku, Name = p.Name, Quantity = qty, UnitPrice = p.Price });
        }
        order.Total = order.Items.Sum(i => i.UnitPrice * i.Quantity);
        Orders.Add(order);
    }
}

public class SampleProduct
{
    public long ProductId { get; set; }
    public string Sku { get; set; } = "";
    public string Name { get; set; } = "";
    public decimal Price { get; set; }
    public bool IsActive { get; set; } = true;
    public int OnHand { get; set; }
    public int Reserved { get; set; }
    public int Available => OnHand - Reserved;
    public int ReorderLevel { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class SampleCustomer
{
    public long CustomerId { get; set; }
    public string FullName { get; set; } = "";
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public bool WhatsAppOptIn { get; set; }
}

public class SampleOrder
{
    public long OrderId { get; set; }
    public string OrderNumber { get; set; } = "";
    public long? ShopifyOrderId { get; set; }
    public string Source { get; set; } = "sample";      // shopify, manual, sample
    public string Status { get; set; } = "new";         // new, ready, short, fulfilled, cancelled
    public long? CustomerId { get; set; }
    public decimal Total { get; set; }
    public string Currency { get; set; } = "PKR";
    public DateTime PlacedAt { get; set; }
    public DateTime? CheckedAt { get; set; }
    public List<string> Tags { get; } = new();
    public List<SampleOrderItem> Items { get; } = new();
}

public class SampleOrderItem
{
    public long? ProductId { get; set; }                // null when the SKU is unknown
    public string Sku { get; set; } = "";
    public string Name { get; set; } = "";
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public int ShortQty { get; set; }                   // set by the stock check
}

public class SampleMovement
{
    public long MovementId { get; set; }
    public long ProductId { get; set; }
    public long? OrderId { get; set; }
    public string Reason { get; set; } = "";            // restock, adjustment, reserve, release, fulfil
    public int QtyChange { get; set; }
    public string? Note { get; set; }
    public string CreatedBy { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class SampleMessage
{
    public long MessageId { get; set; }
    public long? CustomerId { get; set; }
    public long? OrderId { get; set; }
    public string Channel { get; set; } = "whatsapp";
    public string ToAddress { get; set; } = "";
    public string Body { get; set; } = "";
    public string Status { get; set; } = "draft";       // draft, approved, sent, failed, cancelled
    public string? ProviderMessageId { get; set; }
    public string? Error { get; set; }
    public long? RunId { get; set; }
    public string CreatedBy { get; set; } = "";
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? SentAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class SampleRun
{
    public long RunId { get; set; }
    public string RequestText { get; set; } = "";
    public string? Intent { get; set; }
    public string Status { get; set; } = "running";     // running, waiting, done, failed
    public string? Summary { get; set; }
    public string StartedBy { get; set; } = "";
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? FinishedAt { get; set; }
    public List<SampleStep> Steps { get; } = new();
}

public class SampleStep
{
    public int StepNo { get; set; }
    public string Agent { get; set; } = "";             // supervisor, order, inventory, notification
    public string Tool { get; set; } = "";
    public string? Input { get; set; }                  // JSON text, already masked
    public string? Output { get; set; }                 // JSON text, already masked
    public string Status { get; set; } = "ok";          // ok, error
    public int? DurationMs { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
