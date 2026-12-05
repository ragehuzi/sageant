namespace SageantWebApi.Integrations;

// What the Notification Agent needs from WhatsApp. A real Cloud API client can replace the sample one.
public interface IWhatsAppClient
{
    string Mode { get; }                                // "sample" or "live"
    Task<WhatsAppResult> SendAsync(string toPhone, string body);
}

public record WhatsAppResult(bool Ok, string? ProviderMessageId, string? Error);

// Sample mode: nothing leaves the server; it only returns a "sample-..." id.
public class SampleWhatsAppClient : IWhatsAppClient
{
    public string Mode => "sample";

    public Task<WhatsAppResult> SendAsync(string toPhone, string body) =>
        Task.FromResult(new WhatsAppResult(true, $"sample-{Guid.NewGuid():N}"[..15], null));
}
