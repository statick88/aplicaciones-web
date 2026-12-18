FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY GestionProyectos/GestionProyectos.csproj GestionProyectos/
RUN dotnet restore GestionProyectos/GestionProyectos.csproj
COPY GestionProyectos/ GestionProyectos/
RUN dotnet publish GestionProyectos/GestionProyectos.csproj --no-restore -c Release -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out/ .
RUN mkdir -p /data && chown app:app /data
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "GestionProyectos.dll"]
