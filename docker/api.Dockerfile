# Build context: SageantWebApi
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
# restore first so packages are cached until the csproj changes
COPY SageantWebApi.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish SageantWebApi.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
EXPOSE 8080
ENTRYPOINT ["dotnet", "SageantWebApi.dll"]
