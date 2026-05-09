using ChangeProcessManagement.Helpers;
using ChangeProcessManagement.Models;

var builder = WebApplication.CreateBuilder(args);

try
{
    // Add services to the container.
    builder.Services.AddRazorPages();
    builder.Services.AddHttpClient<ChangeProcessManagement.Services.ZendeskService>();

    // Cookie authentication for server-side sessions initialized from Zendesk
    builder.Services.AddAuthentication(options =>
    {
        options.DefaultScheme = Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationDefaults.AuthenticationScheme;
    })
    .AddCookie(options =>
    {
        options.Cookie.Name = "AppAuth";
        options.LoginPath = "/auth/callback"; // not used for Zendesk redirect but helpful for middleware
        options.Cookie.SameSite = Microsoft.AspNetCore.Http.SameSiteMode.Lax;
        options.Cookie.HttpOnly = true;
    });

    builder.Services.AddAuthorization();

    // Session support for storing minimal user info server-side
    builder.Services.AddDistributedMemoryCache();
    builder.Services.AddSession(options =>
    {
        options.Cookie.Name = "AppSession";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = Microsoft.AspNetCore.Http.SameSiteMode.Lax;
        options.IdleTimeout = TimeSpan.FromMinutes(60);
    });

    // Add services
    builder.Services.AddControllers();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen();
    builder.Services.AddAntiforgery(options => options.HeaderName = "RequestVerificationToken");

    builder.Services.Configure<ZendeskSettings>(
        builder.Configuration.GetSection("Zendesk")
    );

    var app = builder.Build();

    var logger = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Startup");
    logger.LogInformation(
        "Application starting. Environment={Env}, ContentRoot={Root}",
        app.Environment.EnvironmentName,
        app.Environment.ContentRootPath);

    // Middleware
    app.UseAuthentication();
    if (app.Environment.IsDevelopment())
    {
        app.UseSwagger();
        app.UseSwaggerUI();
    }

    // Resolve user display name: header → config → Environment.UserName (if person-like) → "User"
    var defaultUserName = app.Configuration["DefaultUserName"];
    app.Use(async (context, next) =>
    {
        string displayName;

        // Prefer the authenticated principal's identity when available
        if (context.User?.Identity != null && context.User.Identity.IsAuthenticated)
        {
            displayName = UserNameHelper.FormatUserName(context.User.Identity);
        }
        else
        {
            displayName = UserNameHelper.ResolveUserName(context, defaultUserName);
        }

        context.Items[UserNameHelper.DisplayNameKey] = displayName;
        await next();
    });

    // Global request logging for diagnostics
    app.Use(async (context, next) =>
    {
        logger.LogDebug("[REQUEST] {Method} {Path}{Query} | User={User}",
            context.Request.Method, context.Request.Path, context.Request.QueryString,
            context.Items[UserNameHelper.DisplayNameKey]);
        await next();
    });

    // Configure the HTTP request pipeline.
    if (!app.Environment.IsDevelopment())
    {
        app.UseExceptionHandler("/Error");
        app.UseHsts();
    }

    app.UseHttpsRedirection();

    // Serve files from wwwroot (static assets like the Risk_Score_Brief.html)
    app.UseStaticFiles();

    // NOTE: Removed automatic server-side redirect to Zendesk.
    // Authentication will be performed via client-side Zendesk session detection.
    app.UseRouting();

    // Session must be enabled before MVC endpoints so controllers can access it
    app.UseSession();

    app.MapControllers();
    app.MapStaticAssets();
    app.MapRazorPages()
       .WithStaticAssets();

    app.Run();
}
catch (Exception ex)
{
    // Write to both stderr and stdout so IIS stdoutLog captures it.
    var message = $"[FATAL] Application startup failed at {DateTime.UtcNow:O}:\n{ex}";
    Console.Error.WriteLine(message);
    Console.WriteLine(message);
    throw;
}
