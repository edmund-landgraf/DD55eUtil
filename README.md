# DD55e Utils API

Node/Express replacement for the IIS minimal API.

## Run

```powershell
npm install
npm start
```

The API listens on `http://localhost:5215` by default.

## Endpoints

- `GET /api/creatures`: paged 5e creature list
- `GET /api/creatures/{id}`: 5e creature detail
- `GET /api/dd35/monsters`: paged 3.5 monster list from `dbo.[dd35.Monsters]`
- `GET /api/monsters35`: same list, used by Adventure Maker (`creature`, `skip`, `take`)
- `GET /api/dd35/monsters/{creature}`: 3.5 monster detail by URL-encoded creature name

The 3.5 monster list supports `skip`, `take`, `q` (or `creature`), `type`, `cr`, and `source` query parameters.
A multi-word `q` or `creature` matches when every word appears in the name, so `giant rat` finds `Rat, Giant`.
For compatibility, the same 3.5 monster endpoints are also available under `/api/monsters` and `/api/dd35.Monsters`.

## Configuration

By default the app uses Windows integrated security against local SQL Server:

```text
Driver={SQL Server Native Client 11.0};Server=DAEDALUS;Database=DD35Util;Trusted_Connection=Yes;Encrypt=no;TrustServerCertificate=Yes
```

Override with environment variables:

- `PORT`: API port, default `5215`
- `HOST`: bind host, default `localhost` (loopback listens on both `127.0.0.1` and `::1`)
- `DB_SERVER`: SQL Server host or instance, default `DAEDALUS`
- `DB_NAME`: database name, default `DD35Util`
- `DB_CONNECTION_STRING`: full ODBC connection string, overrides `DB_SERVER` and `DB_NAME`
