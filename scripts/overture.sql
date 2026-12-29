-- Places from Overture Maps for our area, see docs/decisions/009-overture-shops.md.
-- Needs the DuckDB command line tool, not an npm package. From the project folder:
--   duckdb < scripts/overture.sql
-- Then run npm run data. Overture deletes old releases, so change the date to a current one first.
INSTALL httpfs;
LOAD httpfs;
SET s3_region = 'us-west-2';
COPY (
  SELECT id, names.primary AS name, basic_category AS kind, taxonomy.primary AS detail, round(confidence, 2) AS confidence,
    operating_status AS status, sources[1].dataset AS source, sources[1].license AS license,
    [round(bbox.xmin, 6), round(bbox.ymin, 6)] AS at
  FROM read_parquet('s3://overturemaps-us-west-2/release/2026-12-16.0/theme=places/type=place/*')
  WHERE bbox.xmin BETWEEN 29.897 AND 29.9082 AND bbox.ymin BETWEEN 31.196 AND 31.2025
    AND names.primary IS NOT NULL
  ORDER BY id
) TO 'data/raw/overture.json' (FORMAT json, ARRAY true);
