using Microsoft.AspNetCore.Identity;

namespace Semana6.Api.Services;

public interface IUserVerifier
{
    bool Verify(string username, string password);
}

/// <summary>Public classroom fixture; never enabled outside Development.</summary>
public sealed class DemoUserVerifier(IHostEnvironment environment) : IUserVerifier
{
    private const string Username = "estudiante";
    private readonly PasswordHasher<string> hasher = new();
    private readonly string hash = new PasswordHasher<string>()
        .HashPassword(Username, "Aprende-Web-6!");

    public bool Verify(string username, string password)
    {
        if (!environment.IsDevelopment())
            return false;
        // Perform the same password work even when the username is unknown.
        var validPassword = hasher.VerifyHashedPassword(Username, hash, password)
            != PasswordVerificationResult.Failed;
        return string.Equals(username, Username, StringComparison.Ordinal) && validPassword;
    }
}
