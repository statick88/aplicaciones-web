using System.Collections.Concurrent;
using System.Security.Cryptography;

namespace Semana6.Api.Services;

public sealed record UserSession(string Id, string Username, DateTimeOffset ExpiresAt);

/// <summary>Single-process demo store. Restarting revokes every session.</summary>
public sealed class SessionRegistry(TimeProvider clock, IConfiguration configuration)
{
    private readonly ConcurrentDictionary<string, UserSession> sessions = new();
    private readonly TimeSpan lifetime = TimeSpan.FromSeconds(
        Math.Clamp(configuration.GetValue<int?>("Session:LifetimeSeconds") ?? 900, 1, 86400));

    public UserSession Create(string username)
    {
        foreach (var entry in sessions)
            if (entry.Value.ExpiresAt <= clock.GetUtcNow())
                sessions.TryRemove(entry.Key, out _);

        var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var session = new UserSession(id, username, clock.GetUtcNow().Add(lifetime));
        sessions[id] = session;
        return session;
    }

    public UserSession? Find(string? id)
    {
        if (id is null || !sessions.TryGetValue(id, out var session))
            return null;
        if (session.ExpiresAt > clock.GetUtcNow())
            return session;
        sessions.TryRemove(id, out _);
        return null;
    }

    public void Revoke(string? id)
    {
        if (id is not null)
            sessions.TryRemove(id, out _);
    }
}
