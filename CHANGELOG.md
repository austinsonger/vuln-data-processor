# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2024-02-16

### Added
- Initial release of vulnerability data processor
- NVD API v2.0 client with rate limiting
- Data transformation from NVD format to Gondor KEV schema
- **Drizzle ORM** integration matching Gondor's architecture
- PostgreSQL database integration with upsert support
- Type-safe database operations with Drizzle schema
- Batch processing with configurable batch sizes
- CLI interface with multiple import options
- Dry run mode for testing
- Full TypeScript support with Zod validation
- Environment-based configuration
- Comprehensive documentation and migration guide
- Monorepo-ready structure using same stack as Gondor

### Features
- Fetch CVEs by date range (published or modified)
- Fetch specific CVE by ID
- Automatic pagination for large datasets
- Conflict handling (insert or update)
- Progress tracking and statistics
- Error handling and reporting

### Technical
- Built with Bun and TypeScript
- **Drizzle ORM** for type-safe database operations
- Uses postgres.js as database driver
- Zod for runtime validation
- Compatible with Gondor's database schema
- Follows Gondor's coding conventions and architecture

