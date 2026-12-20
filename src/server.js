const express = require("express");
const { query, querySingle, sql } = require("./db");

const app = express();
const port = Number(process.env.PORT || 5215);
const host = process.env.HOST || "localhost";

app.use(express.json());

app.get("/", (_req, res) => {
  res.redirect("/health");
});

app.get("/health", async (_req, res, next) => {
  try {
    const row = await querySingle("SELECT COUNT(*) AS creatures FROM dbo.[dd55e.Creatures];");
    res.json({
      status: "ok",
      database: process.env.DB_NAME || "DD35Util",
      creatures: row ? row.creatures : 0
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/creatures", async (req, res, next) => {
  try {
    const limit = clamp(toInteger(req.query.take, 50), 1, 200);
    const offset = Math.max(toInteger(req.query.skip, 0), 0);
    const filters = [];
    const inputs = [];

    const q = toOptionalString(req.query.q);
    if (q) {
      filters.push("Name LIKE @q");
      inputs.push({ name: "q", type: sql.NVarChar(300), value: `%${q}%` });
    }

    const animal = toOptionalBoolean(req.query.animal);
    if (animal !== null) {
      filters.push("IsAnimal = @animal");
      inputs.push({ name: "animal", type: sql.Bit, value: animal });
    }

    const cr = toOptionalString(req.query.cr);
    if (cr) {
      filters.push("ChallengeRating = @cr");
      inputs.push({ name: "cr", type: sql.NVarChar(20), value: cr });
    }

    inputs.push({ name: "skip", type: sql.Int, value: offset });
    inputs.push({ name: "take", type: sql.Int, value: limit });

    const where = filters.length === 0 ? "" : `WHERE ${filters.join(" AND ")}`;
    const rows = await query(
      `
      SELECT CreatureId, Name, Size, CreatureType, Alignment, ArmorClass, HitPoints,
             ChallengeRating, Xp, ProficiencyBonus, SourceSection, IsAnimal
      FROM dbo.[dd55e.Creatures]
      ${where}
      ORDER BY Name
      OFFSET @skip ROWS FETCH NEXT @take ROWS ONLY;
      `,
      inputs
    );

    res.json({
      skip: offset,
      take: limit,
      count: rows.length,
      items: rows
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/creatures/:id(\\d+)", async (req, res, next) => {
  try {
    const creature = await querySingle(
      `
      SELECT CreatureId, SourceCreatureKey, Name, Size, CreatureType, Alignment, ArmorClass,
             InitiativeBonus, InitiativeScore, HitPoints, HitPointFormula, SpeedText,
             ChallengeRating, Xp, LairXp, ProficiencyBonus, SensesText, PassivePerception,
             LanguagesText, SourceUrl, SourceSection, IsAnimal, RawStatBlockText
      FROM dbo.[dd55e.Creatures]
      WHERE CreatureId = @id;
      `,
      [{ name: "id", type: sql.Int, value: Number(req.params.id) }]
    );

    if (!creature) {
      res.sendStatus(404);
      return;
    }

    res.json(creature);
  } catch (error) {
    next(error);
  }
});

app.get("/api/creatures/:id(\\d+)/abilities", async (req, res, next) => {
  try {
    const rows = await query(
      `
      SELECT AbilityCode, Score, Modifier, SaveBonus
      FROM dbo.[dd55e.CreatureAbilityScores]
      WHERE CreatureId = @id
      ORDER BY CreatureAbilityScoreId;
      `,
      [{ name: "id", type: sql.Int, value: Number(req.params.id) }]
    );

    res.json(rows.map((row) => ({ ...row, AbilityCode: row.AbilityCode.trim() })));
  } catch (error) {
    next(error);
  }
});

app.get("/api/creatures/:id(\\d+)/features", async (req, res, next) => {
  try {
    res.json(await queryListByCreatureId(req.params.id, `
      SELECT SectionName, FeatureName, UsageText, RechargeText, FeatureText, SortOrder
      FROM dbo.[dd55e.CreatureFeatures]
      WHERE CreatureId = @id
      ORDER BY SortOrder, CreatureFeatureId;
    `));
  } catch (error) {
    next(error);
  }
});

app.get("/api/creatures/:id(\\d+)/defenses", async (req, res, next) => {
  try {
    res.json(await queryListByCreatureId(req.params.id, `
      SELECT DefenseType, DefenseName, RawText
      FROM dbo.[dd55e.CreatureDefenses]
      WHERE CreatureId = @id
      ORDER BY CreatureDefenseId;
    `));
  } catch (error) {
    next(error);
  }
});

app.get("/api/creatures/:id(\\d+)/speeds", async (req, res, next) => {
  try {
    res.json(await queryListByCreatureId(req.params.id, `
      SELECT SpeedType, DistanceFeet, Qualifier, RawText
      FROM dbo.[dd55e.CreatureSpeeds]
      WHERE CreatureId = @id
      ORDER BY CreatureSpeedId;
    `));
  } catch (error) {
    next(error);
  }
});

app.get(
  ["/api/dd35/monsters", "/api/dd35.Monsters", "/api/monsters", "/api/monsters35"],
  async (req, res, next) => {
  try {
    const limit = clamp(toInteger(req.query.take, 50), 1, 200);
    const offset = Math.max(toInteger(req.query.skip, 0), 0);
    const filters = [];
    const inputs = [];

    const q = toOptionalString(req.query.q) || toOptionalString(req.query.creature);
    if (q) {
      addLikeTokens(filters, inputs, "Creature", q);
    }

    const type = toOptionalString(req.query.type);
    if (type) {
      filters.push("Type LIKE @type");
      inputs.push({ name: "type", type: sql.NVarChar(200), value: `%${type}%` });
    }

    const cr = toOptionalString(req.query.cr);
    if (cr) {
      filters.push("CR = @cr");
      inputs.push({ name: "cr", type: sql.NVarChar(20), value: cr });
    }

    const source = toOptionalString(req.query.source);
    if (source) {
      filters.push("Source LIKE @source");
      inputs.push({ name: "source", type: sql.NVarChar(sql.MAX), value: `%${source}%` });
    }

    inputs.push({ name: "skip", type: sql.Int, value: offset });
    inputs.push({ name: "take", type: sql.Int, value: limit });

    const where = filters.length === 0 ? "" : `WHERE ${filters.join(" AND ")}`;
    const rows = await query(
      `
      SELECT Creature, Type, CR, Source, URL
      FROM dbo.[dd35.Monsters]
      ${where}
      ORDER BY Creature
      OFFSET @skip ROWS FETCH NEXT @take ROWS ONLY;
      `,
      inputs
    );

    res.json({
      skip: offset,
      take: limit,
      count: rows.length,
      items: rows
    });
  } catch (error) {
    next(error);
  }
});

app.get(
  ["/api/dd35/monsters/:creature", "/api/dd35.Monsters/:creature", "/api/monsters/:creature"],
  async (req, res, next) => {
  try {
    const creatureName = toOptionalString(req.params.creature);
    if (!creatureName) {
      res.sendStatus(404);
      return;
    }

    const monster = await querySingle(
      `
      SELECT Creature, Type, CR, Source, URL
      FROM dbo.[dd35.Monsters]
      WHERE Creature = @creature;
      `,
      [{ name: "creature", type: sql.NVarChar(300), value: creatureName }]
    );

    if (!monster) {
      res.sendStatus(404);
      return;
    }

    res.json(monster);
  } catch (error) {
    next(error);
  }
  }
);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    type: "about:blank",
    title: "Internal Server Error",
    status: 500,
    detail: process.env.NODE_ENV === "production" ? undefined : err.message
  });
});

async function queryListByCreatureId(id, sqlText) {
  return query(sqlText, [{ name: "id", type: sql.Int, value: Number(id) }]);
}

function addLikeTokens(filters, inputs, column, value) {
  const tokens = value.split(/\s+/).filter(Boolean);
  tokens.forEach((token, index) => {
    const name = `q${index}`;
    filters.push(`${column} LIKE @${name}`);
    inputs.push({ name, type: sql.NVarChar(300), value: `%${escapeLike(token)}%` });
  });
}

function escapeLike(value) {
  return value.replace(/[[%_]/g, (ch) => `[${ch}]`);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function toInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toOptionalString(value) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toOptionalBoolean(value) {
  if (value === undefined) {
    return null;
  }

  if (typeof value === "boolean") {
    return value;
  }

  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no"].includes(normalized)) {
    return false;
  }

  return null;
}

const bindHosts =
  host === "localhost" || host === "127.0.0.1" || host === "::1"
    ? ["127.0.0.1", "::1"]
    : [host];

for (const bindHost of bindHosts) {
  app.listen(port, bindHost, () => {
    const shown = bindHost.includes(":") ? `[${bindHost}]` : bindHost;
    console.log(`DD55e API listening at http://${shown}:${port}`);
  }).on("error", (error) => {
    console.error(`Failed to bind ${bindHost}:${port}: ${error.message}`);
  });
}
