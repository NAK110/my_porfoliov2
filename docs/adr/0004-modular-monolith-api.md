# The API is a modular monolith

`apps/api` is one deployable, split into one folder per domain under `src/modules`, such as `profile`. A module owns its routes, its seed data and the queries for its tables. Other code imports a module only through its `index.ts`. A module that needs data from another calls that module's exports and does not query its tables. Code that belongs to no domain, such as the database client, lives in `src/shared`. One folder per layer (all routes together, all services together) was rejected because every feature would then touch every folder.

A module starts with only the files it needs. Add a service or repository file when the module has logic to put in it.
