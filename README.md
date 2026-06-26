# DD55e Utils API

Node/Express replacement for the IIS minimal API.

## Run

```powershell
npm install
npm start
```

The API listens on `http://localhost:5215` by default.

## Configuration

By default the app uses Windows integrated security against local SQL Server:

```text
Driver={SQL Server Native Client 11.0};Server=DAEDALUS;Database=DD35Util;Trusted_Connection=Yes;Encrypt=no;TrustServerCertificate=Yes
```

Override with environment variables:

- `PORT`: API port, default `5215`
- `HOST`: bind host, default `localhost`
- `DB_SERVER`: SQL Server host or instance, default `DAEDALUS`
- `DB_NAME`: database name, default `DD35Util`
- `DB_CONNECTION_STRING`: full ODBC connection string, overrides `DB_SERVER` and `DB_NAME`
