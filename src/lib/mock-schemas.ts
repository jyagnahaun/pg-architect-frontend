import type { DbSchema, DbTable } from "@/types/database.types";

export function getMockSchema(dbType: string, databaseName: string): DbSchema {
  const extractedAt = new Date().toISOString();
  const pgVersion = `${dbType.toUpperCase()} Mock Server`;

  let tables: DbTable[] = [];

  switch (dbType) {
    case "mysql":
    case "mariadb":
      tables = [
        {
          schema: "public",
          name: "users",
          rowCount: 1250,
          hasRLS: false,
          columns: [
            { name: "id", ordinalPosition: 1, dataType: "int", udtName: "int", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "email", ordinalPosition: 2, dataType: "varchar(255)", udtName: "varchar", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "password_hash", ordinalPosition: 3, dataType: "varchar(255)", udtName: "varchar", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "created_at", ordinalPosition: 4, dataType: "datetime", udtName: "datetime", isNullable: true, defaultValue: "CURRENT_TIMESTAMP", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "updated_at", ordinalPosition: 5, dataType: "datetime", udtName: "datetime", isNullable: true, defaultValue: "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "PRIMARY", columns: ["id"], isUnique: true, isPrimary: true, indexType: "BTREE", isPartial: false, predicate: null, scansCount: 1250 },
            { name: "idx_users_email", columns: ["email"], isUnique: true, isPrimary: false, indexType: "BTREE", isPartial: false, predicate: null, scansCount: 840 },
          ],
          constraints: [
            { name: "PRIMARY", type: "PRIMARY KEY", columns: ["id"], definition: "PRIMARY KEY (id)" },
            { name: "idx_users_email", type: "UNIQUE", columns: ["email"], definition: "UNIQUE KEY idx_users_email (email)" },
          ],
          policies: [],
          triggers: [],
        },
        {
          schema: "public",
          name: "orders",
          rowCount: 4320,
          hasRLS: false,
          columns: [
            { name: "id", ordinalPosition: 1, dataType: "int", udtName: "int", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "user_id", ordinalPosition: 2, dataType: "int", udtName: "int", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: true, foreignKeyRef: { table: "users", column: "id" } },
            { name: "total_amount", ordinalPosition: 3, dataType: "decimal(10,2)", udtName: "decimal", isNullable: false, defaultValue: "0.00", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "status", ordinalPosition: 4, dataType: "varchar(50)", udtName: "varchar", isNullable: false, defaultValue: "'pending'", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "created_at", ordinalPosition: 5, dataType: "datetime", udtName: "datetime", isNullable: true, defaultValue: "CURRENT_TIMESTAMP", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "PRIMARY", columns: ["id"], isUnique: true, isPrimary: true, indexType: "BTREE", isPartial: false, predicate: null, scansCount: 4320 },
            { name: "fk_orders_user", columns: ["user_id"], isUnique: false, isPrimary: false, indexType: "BTREE", isPartial: false, predicate: null, scansCount: 2120 },
          ],
          constraints: [
            { name: "PRIMARY", type: "PRIMARY KEY", columns: ["id"], definition: "PRIMARY KEY (id)" },
            { name: "fk_orders_user", type: "FOREIGN KEY", columns: ["user_id"], definition: "FOREIGN KEY (user_id) REFERENCES users (id)" },
          ],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "mssql":
      tables = [
        {
          schema: "dbo",
          name: "Users",
          rowCount: 850,
          hasRLS: false,
          columns: [
            { name: "Id", ordinalPosition: 1, dataType: "int", udtName: "int", isNullable: false, defaultValue: "IDENTITY", isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "Email", ordinalPosition: 2, dataType: "nvarchar(255)", udtName: "nvarchar", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "CreatedAt", ordinalPosition: 3, dataType: "datetime2", udtName: "datetime2", isNullable: false, defaultValue: "sysdatetime()", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "PK__Users", columns: ["Id"], isUnique: true, isPrimary: true, indexType: "CLUSTERED", isPartial: false, predicate: null, scansCount: 850 },
            { name: "UQ__Users__Email", columns: ["Email"], isUnique: true, isPrimary: false, indexType: "NONCLUSTERED", isPartial: false, predicate: null, scansCount: 410 },
          ],
          constraints: [
            { name: "PK__Users", type: "PRIMARY KEY", columns: ["Id"], definition: "PRIMARY KEY CLUSTERED (Id)" },
          ],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "mongodb":
      tables = [
        {
          schema: "collection",
          name: "users",
          rowCount: 10400,
          hasRLS: false,
          columns: [
            { name: "_id", ordinalPosition: 1, dataType: "ObjectId", udtName: "ObjectId", isNullable: false, defaultValue: "UUID", isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "email", ordinalPosition: 2, dataType: "string", udtName: "string", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "profile", ordinalPosition: 3, dataType: "object", udtName: "object", isNullable: true, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "createdAt", ordinalPosition: 4, dataType: "date", udtName: "date", isNullable: false, defaultValue: "now()", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "_id_", columns: ["_id"], isUnique: true, isPrimary: true, indexType: "hashed/raw", isPartial: false, predicate: null, scansCount: 10400 },
            { name: "email_1", columns: ["email"], isUnique: true, isPrimary: false, indexType: "ascending", isPartial: false, predicate: null, scansCount: 4200 },
          ],
          constraints: [],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "redis":
      tables = [
        {
          schema: "db0",
          name: "user:session:*",
          rowCount: 450,
          hasRLS: false,
          columns: [
            { name: "key", ordinalPosition: 1, dataType: "string", udtName: "string", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "value", ordinalPosition: 2, dataType: "hash", udtName: "hash", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "ttl_seconds", ordinalPosition: 3, dataType: "integer", udtName: "integer", isNullable: true, defaultValue: "3600", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "KEY_INDEX", columns: ["key"], isUnique: true, isPrimary: true, indexType: "key-lookup", isPartial: false, predicate: null, scansCount: 450 },
          ],
          constraints: [],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "sqlite":
      tables = [
        {
          schema: "main",
          name: "users",
          rowCount: 150,
          hasRLS: false,
          columns: [
            { name: "id", ordinalPosition: 1, dataType: "INTEGER", udtName: "integer", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "email", ordinalPosition: 2, dataType: "TEXT", udtName: "text", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "created_at", ordinalPosition: 3, dataType: "TEXT", udtName: "text", isNullable: true, defaultValue: "CURRENT_TIMESTAMP", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "sqlite_autoindex_users_1", columns: ["id"], isUnique: true, isPrimary: true, indexType: "btree", isPartial: false, predicate: null, scansCount: 150 },
          ],
          constraints: [],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "oracle":
      tables = [
        {
          schema: "SYSTEM",
          name: "USERS",
          rowCount: 3200,
          hasRLS: false,
          columns: [
            { name: "USER_ID", ordinalPosition: 1, dataType: "NUMBER(19,0)", udtName: "NUMBER", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "EMAIL", ordinalPosition: 2, dataType: "VARCHAR2(255)", udtName: "VARCHAR2", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "CREATED_AT", ordinalPosition: 3, dataType: "DATE", udtName: "DATE", isNullable: false, defaultValue: "SYSDATE", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "SYS_C0010992", columns: ["USER_ID"], isUnique: true, isPrimary: true, indexType: "NORMAL", isPartial: false, predicate: null, scansCount: 3200 },
          ],
          constraints: [
            { name: "SYS_C0010992", type: "PRIMARY KEY", columns: ["USER_ID"], definition: "PRIMARY KEY (USER_ID)" },
          ],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "elasticsearch":
      tables = [
        {
          schema: "index",
          name: "product_catalog",
          rowCount: 980,
          hasRLS: false,
          columns: [
            { name: "id", ordinalPosition: 1, dataType: "keyword", udtName: "keyword", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "title", ordinalPosition: 2, dataType: "text", udtName: "text", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "price", ordinalPosition: 3, dataType: "double", udtName: "double", isNullable: false, defaultValue: "0.0", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "in_stock", ordinalPosition: 4, dataType: "boolean", udtName: "boolean", isNullable: false, defaultValue: "true", isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "_id", columns: ["id"], isUnique: true, isPrimary: true, indexType: "inverted", isPartial: false, predicate: null, scansCount: 980 },
          ],
          constraints: [],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "cassandra":
      tables = [
        {
          schema: "keyspace",
          name: "users_by_email",
          rowCount: 6100,
          hasRLS: false,
          columns: [
            { name: "email", ordinalPosition: 1, dataType: "text", udtName: "text", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "user_id", ordinalPosition: 2, dataType: "uuid", udtName: "uuid", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "created_at", ordinalPosition: 3, dataType: "timestamp", udtName: "timestamp", isNullable: true, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [
            { name: "PRIMARY_KEY", columns: ["email"], isUnique: true, isPrimary: true, indexType: "partition-key", isPartial: false, predicate: null, scansCount: 6100 },
          ],
          constraints: [],
          policies: [],
          triggers: [],
        }
      ];
      break;

    case "snowflake":
      tables = [
        {
          schema: "ANALYTICS",
          name: "USER_EVENTS",
          rowCount: 250000,
          hasRLS: false,
          columns: [
            { name: "EVENT_ID", ordinalPosition: 1, dataType: "VARCHAR(16777216)", udtName: "VARCHAR", isNullable: false, defaultValue: null, isPrimaryKey: true, isForeignKey: false, foreignKeyRef: null },
            { name: "USER_ID", ordinalPosition: 2, dataType: "VARCHAR(16777216)", udtName: "VARCHAR", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "EVENT_TYPE", ordinalPosition: 3, dataType: "VARCHAR(100)", udtName: "VARCHAR", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
            { name: "EVENT_TIMESTAMP", ordinalPosition: 4, dataType: "TIMESTAMP_NTZ(9)", udtName: "TIMESTAMP_NTZ", isNullable: false, defaultValue: null, isPrimaryKey: false, isForeignKey: false, foreignKeyRef: null },
          ],
          indexes: [],
          constraints: [
            { name: "PK_USER_EVENTS", type: "PRIMARY KEY", columns: ["EVENT_ID"], definition: "PRIMARY KEY (EVENT_ID)" },
          ],
          policies: [],
          triggers: [],
        }
      ];
      break;

    default:
      tables = [];
  }

  return {
    extractedAt,
    pgVersion,
    databaseName,
    tables,
    views: [],
    materializedViews: [],
  };
}
