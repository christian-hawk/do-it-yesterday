# 📦 Database Migration System

A streamlined and robust migration system for your backend, featuring production safety checks, automated backups, and full rollback support.

## 🚀 Quick Start

First, ensure your `.env` file is correctly configured with your database credentials.

| Command                     | Description                                    |
| --------------------------- | ---------------------------------------------- |
| `npm run migration:create <name>` | Create a new, timestamped migration file.      |
| `npm run migration:run`         | Execute all pending migrations.                |
| `npm run migration:rollback`      | Roll back the most recent migration.           |
| `npm run migration:status`      | Show which migrations have run and are pending.|
| `npm run migration:backup`      | Create an immediate backup of the database.    |

---

## 👨‍💻 Development vs. 🏭 Production Workflow

It is **critical** to understand the difference between running migrations in development versus a staging or production environment.

### Development

In development, you should use the standard commands. They use **`ts-node`** to compile and run your TypeScript migration files on the fly.

```bash
# In development, run against .ts source files
npm run migration:run
```

### Production

In a production environment, your application should run from compiled JavaScript code. Your migration scripts must do the same. **Do not install `ts-node` or other `devDependencies` in production.**

**Step 1: Build Your Project**
First, compile your TypeScript project to JavaScript. This command typically creates a `dist` folder.

```bash
npm run build
```

**Step 2: Add Production-Specific Scripts**
Add the following scripts to your `package.json`. These use `node` to execute the compiled `.js` files from the `dist` folder.

```json
"scripts": {
  "migration:run:prod": "node dist/migrations/cli.js run",
  "migration:rollback:prod": "node dist/migrations/cli.js rollback"
}
```

**Step 3: Run the Production Command**
Execute the migration using the `prod` script.

```bash
# In production, run the compiled .js file
npm run migration:run:prod
```

---

## 🛡️ Best Practices & Safety

* **Always Backup:** Before running migrations in production, always create a backup. You can use the built-in command:
    ```bash
    npm run migration:backup -- --description "pre-release-v1.2"
    ```
* **Test on Staging:** Never run a new migration in production without first testing it on a staging environment that mirrors production as closely as possible.
* **Keep Migrations Small:** Each migration should handle one atomic change (e.g., add one table, alter one column). This makes rollbacks safer and debugging easier.
* **Always Implement `down`:** Every migration must have a corresponding `down` method to ensure it can be safely rolled back.

---

## 🔧 Advanced Usage

### Rollback Multiple Steps

You can roll back more than one migration at a time using the `--steps` option.

```bash
# Roll back the last 3 migrations
npm run migration:rollback -- --steps=3
```

### Architecture

This migration system is built with:
-   **TypeORM** for database schema management and query execution.
-   **Commander.js** for a clean and extensible command-line interface.
-   **NestJS ConfigModule** as the single source of truth for all configurations.