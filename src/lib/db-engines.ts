// Catalog of supported database engines for the connection picker and
// AI dialect targeting. `id` is what gets persisted and sent to the AI.

export type DbEngineId =
  // Relational
  | "postgresql" | "mysql" | "mariadb" | "mssql" | "oracle" | "sqlite" | "db2"
  // Document
  | "mongodb" | "couchdb" | "couchbase" | "ravendb"
  // Key-Value
  | "redis" | "dynamodb" | "riak" | "aerospike"
  // Wide-Column
  | "cassandra" | "hbase" | "bigtable" | "scylladb"
  // Graph
  | "neo4j" | "neptune" | "arangodb" | "tigergraph"
  // Time-Series
  | "timescaledb" | "influxdb" | "opentsdb" | "questdb"
  // Search
  | "elasticsearch" | "opensearch" | "solr"
  // Vector
  | "pinecone" | "weaviate" | "qdrant" | "milvus" | "chroma"
  // NewSQL
  | "cockroachdb" | "tidb" | "yugabytedb" | "singlestore"
  // In-Memory
  | "saphana" | "voltdb"
  // Warehouse / Analytics
  | "snowflake" | "bigquery" | "redshift" | "clickhouse" | "druid"
  // Multi-Model
  | "orientdb" | "cosmosdb";

export interface DbEngine {
  id: DbEngineId;
  label: string;
  category: string;
  defaultPort?: number;
  // Whether the in-app connection tester / schema extractor supports this engine.
  // Today only postgres-wire-compatible engines work end-to-end.
  liveDriver: boolean;
  // Hint passed to the AI for dialect targeting.
  dialectHint: string;
}

export const DB_ENGINES: DbEngine[] = [
  // Relational
  { id: "postgresql", label: "PostgreSQL", category: "Relational (SQL)", defaultPort: 5432, liveDriver: true, dialectHint: "PostgreSQL — use gen_random_uuid(), jsonb, timestamptz, CREATE INDEX CONCURRENTLY, RLS policies." },
  { id: "mysql", label: "MySQL", category: "Relational (SQL)", defaultPort: 3306, liveDriver: false, dialectHint: "MySQL 8 — use BIGINT AUTO_INCREMENT or UUID() default, DATETIME, InnoDB, no CONCURRENTLY; use pt-online-schema-change patterns for zero-downtime." },
  { id: "mariadb", label: "MariaDB", category: "Relational (SQL)", defaultPort: 3306, liveDriver: false, dialectHint: "MariaDB — like MySQL; you may use sequences and INVISIBLE columns. No CONCURRENTLY index." },
  { id: "mssql", label: "Microsoft SQL Server", category: "Relational (SQL)", defaultPort: 1433, liveDriver: false, dialectHint: "T-SQL — NVARCHAR, IDENTITY or NEWSEQUENTIALID(), DATETIME2, WITH (ONLINE = ON) for low-lock index builds." },
  { id: "oracle", label: "Oracle Database", category: "Relational (SQL)", defaultPort: 1521, liveDriver: false, dialectHint: "Oracle PL/SQL — NUMBER, VARCHAR2, sequences + triggers for PKs, TIMESTAMP WITH TIME ZONE." },
  { id: "sqlite", label: "SQLite", category: "Relational (SQL)", liveDriver: false, dialectHint: "SQLite — INTEGER PRIMARY KEY AUTOINCREMENT, TEXT, no concurrent DDL; wrap migrations in transactions." },
  { id: "db2", label: "IBM Db2", category: "Relational (SQL)", defaultPort: 50000, liveDriver: false, dialectHint: "IBM Db2 SQL — GENERATED ALWAYS AS IDENTITY, TIMESTAMP, REORG TABLE after column adds." },
  // Document
  { id: "mongodb", label: "MongoDB", category: "Document", defaultPort: 27017, liveDriver: false, dialectHint: "MongoDB — emit shell scripts: db.createCollection(), validator $jsonSchema, db.<col>.createIndex(). No SQL." },
  { id: "couchdb", label: "CouchDB", category: "Document", defaultPort: 5984, liveDriver: false, dialectHint: "CouchDB — design documents with views; PUT /db, _design/<name> with map functions." },
  { id: "couchbase", label: "Couchbase", category: "Document", defaultPort: 8091, liveDriver: false, dialectHint: "Couchbase — N1QL CREATE COLLECTION, CREATE INDEX … USING GSI." },
  { id: "ravendb", label: "RavenDB", category: "Document", defaultPort: 8080, liveDriver: false, dialectHint: "RavenDB — collection + index definitions as JSON, Auto-Indexes by default." },
  // Key-Value
  { id: "redis", label: "Redis", category: "Key-Value", defaultPort: 6379, liveDriver: false, dialectHint: "Redis — emit redis-cli commands: HSET, EXPIRE, FT.CREATE for RediSearch indexes." },
  { id: "dynamodb", label: "Amazon DynamoDB", category: "Key-Value", liveDriver: false, dialectHint: "DynamoDB — CreateTable JSON with KeySchema, AttributeDefinitions, GlobalSecondaryIndexes." },
  { id: "riak", label: "Riak", category: "Key-Value", defaultPort: 8087, liveDriver: false, dialectHint: "Riak KV — bucket-type configs and 2i indexes." },
  { id: "aerospike", label: "Aerospike", category: "Key-Value", defaultPort: 3000, liveDriver: false, dialectHint: "Aerospike — namespace/set/bin model; aql CREATE INDEX." },
  // Wide-Column
  { id: "cassandra", label: "Apache Cassandra", category: "Wide-Column", defaultPort: 9042, liveDriver: false, dialectHint: "Cassandra CQL — CREATE TABLE with PRIMARY KEY ((partition), cluster), no JOINs, denormalize." },
  { id: "hbase", label: "Apache HBase", category: "Wide-Column", defaultPort: 16000, liveDriver: false, dialectHint: "HBase shell — create '<table>', {NAME => '<cf>'}; design around row-key + column families." },
  { id: "bigtable", label: "Google Bigtable", category: "Wide-Column", liveDriver: false, dialectHint: "Bigtable — cbt createtable, column families; design row keys for range scans." },
  { id: "scylladb", label: "ScyllaDB", category: "Wide-Column", defaultPort: 9042, liveDriver: false, dialectHint: "ScyllaDB CQL — Cassandra-compatible; same partition-key rules." },
  // Graph
  { id: "neo4j", label: "Neo4j", category: "Graph", defaultPort: 7687, liveDriver: false, dialectHint: "Neo4j Cypher — CREATE CONSTRAINT … REQUIRE … IS UNIQUE; CREATE INDEX FOR (n:Label) ON (n.prop)." },
  { id: "neptune", label: "Amazon Neptune", category: "Graph", liveDriver: false, dialectHint: "Neptune — Gremlin or openCypher; no DDL, schema is implicit via vertex/edge labels." },
  { id: "arangodb", label: "ArangoDB", category: "Graph / Multi-Model", defaultPort: 8529, liveDriver: false, dialectHint: "ArangoDB — db._createDocumentCollection, db._createEdgeCollection, ensureIndex({ type, fields })." },
  { id: "tigergraph", label: "TigerGraph", category: "Graph", liveDriver: false, dialectHint: "TigerGraph GSQL — CREATE VERTEX, CREATE …EDGE, CREATE GRAPH." },
  // Time-Series
  { id: "timescaledb", label: "TimescaleDB", category: "Time-Series", defaultPort: 5432, liveDriver: false, dialectHint: "TimescaleDB — PostgreSQL + create_hypertable(), add_dimension(), continuous aggregates, compression policies." },
  { id: "influxdb", label: "InfluxDB", category: "Time-Series", defaultPort: 8086, liveDriver: false, dialectHint: "InfluxDB 2 — buckets + Flux; tag vs field design." },
  { id: "opentsdb", label: "OpenTSDB", category: "Time-Series", defaultPort: 4242, liveDriver: false, dialectHint: "OpenTSDB — metric + tag design, no DDL." },
  { id: "questdb", label: "QuestDB", category: "Time-Series", defaultPort: 8812, liveDriver: false, dialectHint: "QuestDB SQL — CREATE TABLE … TIMESTAMP(ts) PARTITION BY DAY." },
  // Search
  { id: "elasticsearch", label: "Elasticsearch", category: "Search", defaultPort: 9200, liveDriver: false, dialectHint: "Elasticsearch — PUT /<index> with mappings { properties: { … } } and settings.analysis." },
  { id: "opensearch", label: "OpenSearch", category: "Search", defaultPort: 9200, liveDriver: false, dialectHint: "OpenSearch — Elasticsearch-compatible mappings; PUT /<index>." },
  { id: "solr", label: "Apache Solr", category: "Search", defaultPort: 8983, liveDriver: false, dialectHint: "Solr — schema.xml or Schema API: add-field, add-copy-field, add-dynamic-field." },
  // Vector
  { id: "pinecone", label: "Pinecone", category: "Vector", liveDriver: false, dialectHint: "Pinecone — createIndex({ name, dimension, metric, spec: { serverless: { cloud, region } } })." },
  { id: "weaviate", label: "Weaviate", category: "Vector", defaultPort: 8080, liveDriver: false, dialectHint: "Weaviate — class definitions JSON with properties + vectorizer." },
  { id: "qdrant", label: "Qdrant", category: "Vector", defaultPort: 6333, liveDriver: false, dialectHint: "Qdrant — PUT /collections/<name> { vectors: { size, distance } }, payload schema." },
  { id: "milvus", label: "Milvus", category: "Vector", defaultPort: 19530, liveDriver: false, dialectHint: "Milvus — CollectionSchema with FieldSchema; create_index with IVF_FLAT/HNSW." },
  { id: "chroma", label: "Chroma", category: "Vector", defaultPort: 8000, liveDriver: false, dialectHint: "Chroma — client.create_collection(name, metadata, embedding_function)." },
  // NewSQL
  { id: "cockroachdb", label: "CockroachDB", category: "NewSQL", defaultPort: 26257, liveDriver: false, dialectHint: "CockroachDB — PostgreSQL dialect; gen_random_uuid(); use ALTER TABLE … ADD COLUMN online; no CONCURRENTLY keyword." },
  { id: "tidb", label: "TiDB", category: "NewSQL", defaultPort: 4000, liveDriver: false, dialectHint: "TiDB — MySQL-compatible; AUTO_RANDOM PKs preferred for write scaling." },
  { id: "yugabytedb", label: "YugabyteDB", category: "NewSQL", defaultPort: 5433, liveDriver: false, dialectHint: "YugabyteDB — PostgreSQL-compatible; HASH/ASC partitioning in PRIMARY KEY." },
  { id: "singlestore", label: "SingleStore", category: "NewSQL", defaultPort: 3306, liveDriver: false, dialectHint: "SingleStore — MySQL dialect + SHARD KEY, SORT KEY, COLUMNSTORE." },
  // In-Memory
  { id: "saphana", label: "SAP HANA", category: "In-Memory", defaultPort: 30015, liveDriver: false, dialectHint: "SAP HANA SQL — COLUMN TABLE, NVARCHAR, sequences." },
  { id: "voltdb", label: "VoltDB", category: "In-Memory", defaultPort: 21212, liveDriver: false, dialectHint: "VoltDB — DDL with PARTITION ON COLUMN, stored procedures." },
  // Warehouse
  { id: "snowflake", label: "Snowflake", category: "Warehouse / Analytics", liveDriver: false, dialectHint: "Snowflake — VARIANT, CLUSTER BY, WAREHOUSE-aware; no indexes." },
  { id: "bigquery", label: "Google BigQuery", category: "Warehouse / Analytics", liveDriver: false, dialectHint: "BigQuery Standard SQL — PARTITION BY DATE(ts), CLUSTER BY, no PK enforcement, STRUCT/ARRAY." },
  { id: "redshift", label: "Amazon Redshift", category: "Warehouse / Analytics", defaultPort: 5439, liveDriver: false, dialectHint: "Redshift — DISTKEY, SORTKEY, ENCODE; no enforced constraints." },
  { id: "clickhouse", label: "ClickHouse", category: "Warehouse / Analytics", defaultPort: 9000, liveDriver: false, dialectHint: "ClickHouse — MergeTree engines, ORDER BY, PARTITION BY toYYYYMM(ts)." },
  { id: "druid", label: "Apache Druid", category: "Warehouse / Analytics", defaultPort: 8888, liveDriver: false, dialectHint: "Druid — ingestion spec JSON; segmentGranularity, dimensions, metrics." },
  // Multi-Model
  { id: "orientdb", label: "OrientDB", category: "Multi-Model", defaultPort: 2424, liveDriver: false, dialectHint: "OrientDB — CREATE CLASS, CREATE PROPERTY, CREATE INDEX; supports document + graph." },
  { id: "cosmosdb", label: "Azure Cosmos DB", category: "Multi-Model", liveDriver: false, dialectHint: "Cosmos DB — container definitions with partitionKey, indexingPolicy; SQL, MongoDB, Cassandra, Gremlin APIs." },
];

export const DB_ENGINES_BY_ID: Record<DbEngineId, DbEngine> = Object.fromEntries(
  DB_ENGINES.map((e) => [e.id, e]),
) as Record<DbEngineId, DbEngine>;

export function getEngine(id: DbEngineId | string | null | undefined): DbEngine {
  if (id && id in DB_ENGINES_BY_ID) return DB_ENGINES_BY_ID[id as DbEngineId];
  return DB_ENGINES_BY_ID.postgresql;
}

export const DB_ENGINE_CATEGORIES: string[] = Array.from(
  new Set(DB_ENGINES.map((e) => e.category)),
);
