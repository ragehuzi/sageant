using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using SageantWebApi.Data;
using SageantWebApi.Integrations;

try { DotNetEnv.Env.TraversePath().Load(); }
catch (FileNotFoundException) { }   // on Azure there is no .env file, so ignore it

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

// sample data in memory for orders, stock, messages and agent runs (no tables yet)
builder.Services.AddSingleton<SampleStore>();
// Shopify and WhatsApp in sample mode; swap in real clients here later
builder.Services.AddSingleton<IShopifyClient, SampleShopifyClient>();
builder.Services.AddSingleton<IWhatsAppClient, SampleWhatsAppClient>();

// JWT settings come from .env locally and from App settings on Azure
var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
    throw new InvalidOperationException("Jwt:Key is missing or shorter than 32 characters.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

// two kinds of token: the organisation (kind=org) and a team member (kind=user)
// old org tokens have no kind, so anything that is not "user" counts as org
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("OrgOnly", p => p.RequireAssertion(c => c.User.FindFirst("kind")?.Value != "user"));
    options.AddPolicy("UserOnly", p => p.RequireClaim("kind", "user"));
});

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "Sageant");
        options.RoutePrefix = "sageant";
    });
}

app.UseHttpsRedirection();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();