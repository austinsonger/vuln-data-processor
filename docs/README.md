# Documentation Hub

Welcome to the vulnerability data processor documentation. This guide will help you navigate all available resources.

---

## 🚀 Quick Start

**New to this project?** Start here:
- [Getting Started Guide](GETTING_STARTED.md) - 5-minute quick start
- [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md) - Deploy to production
- [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md) - Database setup

---

## 📚 Documentation by Category

### 🚀 Deployment & Infrastructure

Deploy the vulnerability data processor to serverless platforms:

- **[Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)** - Complete deployment instructions
  - Local development setup
  - Google Cloud Functions deployment
  - Cloudflare Workers deployment
  - Environment variables
  - Testing & verification
  - Monitoring & logs
  - Troubleshooting

---

### 🗄️ Database & Cloud SQL

Set up and manage the PostgreSQL database:

- **[Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md)** - Complete Cloud SQL reference
  - Database information & credentials
  - Connection strings (Cloud Functions, local, external)
  - Quick start setup
  - Data migration process
  - Troubleshooting
  - Verification steps

---

### 🏗️ Architecture & Design

Understand the system architecture and design decisions:

- **[Serverless Architecture](architecture/SERVERLESS_ARCHITECTURE.md)** - Architecture overview
  - Architectural changes for serverless
  - Stateless execution
  - Code changes required
  - Testing strategy
  - Deployment considerations

- **[Migration Guide](architecture/MIGRATION_GUIDE.md)** - Migrating from Gondor
  - Migration process
  - Data transfer steps
  - Verification procedures

---

### 💻 Development & Testing

Develop and test the vulnerability data processor:

- **[Testing Guide](development/TESTING_GUIDE.md)** - Complete testing procedures
  - Database connection testing
  - NVD API testing
  - Data transformation testing
  - Cloud Functions testing
  - Cloudflare Workers testing
  - Integration testing
  - Performance testing

---

### ⚙️ Operations & Maintenance

Operate and maintain the system in production:

- **[Remediation Guide](operations/REMEDIATION_GUIDE.md)** - Security remediation steps
  - Password rotation procedures
  - Secret Manager updates
  - Deployment verification
  - Troubleshooting

---

### 📖 Reference & Historical

Historical context and reference materials:

- **[Conversation Summary](reference/CONVERSATION_SUMMARY.md)** - Project history & context
  - Previous discussions
  - Design decisions
  - Implementation notes

- **[Data Integrity Findings](reference/DATA_INTEGRITY_FINDINGS.md)** - Data analysis results
  - EPSS data integrity findings
  - Data quality metrics
  - Validation results

---

## 🔍 Find Information By Topic

### Deployment & Infrastructure
- How do I deploy to Cloud Functions? → [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)
- How do I deploy to Cloudflare Workers? → [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)
- How do I set up the database? → [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md)
- How do I monitor the system? → [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md#monitoring--logs)

### Database & Connections
- What's the database connection string? → [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md#connection-strings)
- How do I migrate data? → [Migration Guide](architecture/MIGRATION_GUIDE.md)
- How do I troubleshoot connection issues? → [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md#troubleshooting)

### Development & Testing
- How do I test locally? → [Testing Guide](development/TESTING_GUIDE.md)
- How do I test in Cloud Functions? → [Testing Guide](development/TESTING_GUIDE.md)
- How do I test in Cloudflare Workers? → [Testing Guide](development/TESTING_GUIDE.md)

### Operations & Maintenance
- How do I rotate the database password? → [Remediation Guide](operations/REMEDIATION_GUIDE.md)
- How do I update secrets? → [Remediation Guide](operations/REMEDIATION_GUIDE.md)
- How do I troubleshoot issues? → [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md#troubleshooting)

---

## 📊 Documentation Statistics

- **Total Files**: 12 organized documents
- **Total Categories**: 6 (Deployment, Database, Architecture, Development, Operations, Reference)
- **Coverage**: Complete end-to-end documentation
- **Last Updated**: February 17, 2026

---

## 🎯 Common Tasks

### Deploy to Production
1. Read: [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)
2. Ensure: [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md) is complete
3. Test: [Testing Guide](development/TESTING_GUIDE.md)
4. Deploy: Follow deployment steps

### Set Up Database
1. Read: [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md)
2. Follow: Quick start section
3. Verify: Verification steps
4. Test: [Testing Guide](development/TESTING_GUIDE.md)

### Troubleshoot Issues
1. Check: [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md#troubleshooting)
2. Check: [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md#troubleshooting)
3. Review: [Testing Guide](development/TESTING_GUIDE.md)
4. Reference: [Remediation Guide](operations/REMEDIATION_GUIDE.md)

---

## 📞 Need Help?

- **Deployment issues?** → [Deployment Guide - Troubleshooting](deployment/DEPLOYMENT_GUIDE.md#troubleshooting)
- **Database issues?** → [Cloud SQL Guide - Troubleshooting](database/CLOUD_SQL_GUIDE.md#troubleshooting)
- **Testing issues?** → [Testing Guide](development/TESTING_GUIDE.md)
- **Security issues?** → [Remediation Guide](operations/REMEDIATION_GUIDE.md)

---

## 📋 File Organization

```
docs/
├── README.md                          # This file
├── GETTING_STARTED.md                 # Quick start guide
├── deployment/
│   └── DEPLOYMENT_GUIDE.md            # Deployment instructions
├── database/
│   └── CLOUD_SQL_GUIDE.md             # Database setup & reference
├── architecture/
│   ├── SERVERLESS_ARCHITECTURE.md     # Architecture overview
│   └── MIGRATION_GUIDE.md             # Migration procedures
├── development/
│   └── TESTING_GUIDE.md               # Testing procedures
├── operations/
│   └── REMEDIATION_GUIDE.md           # Operations & remediation
└── reference/
    ├── CONVERSATION_SUMMARY.md        # Historical context
    └── DATA_INTEGRITY_FINDINGS.md     # Data analysis results
```

---

**Last Updated**: February 17, 2026  
**Status**: ✅ Complete & Organized

