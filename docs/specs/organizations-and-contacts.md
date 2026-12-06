# Spec: Organizations and contacts

Part of the spec for Accountable. Read `docs/spec.md` first: it summarizes the whole product, and its index says which file holds each decision, requirement (R) and design section (D).

## Requirements

### Records

**R1 Organization**: a company we do business with. `name` (required, up to 200 characters), `website` (optional, must be a valid http or https address), `industry` (optional free text, with suggestions from the values already used), `notes` (optional, multi-line). An organization has many contacts and many deals.

**R2 Contact**: a person we deal with, including leads and customers. `name` (required), `email` (optional, valid format), `phone` (optional free text), `job_title` (optional), `organization` (optional), `status` (required; one of `lead`, `qualified`, `customer`; new contacts start as `lead`). A lead is a contact with the lead status, so there's no separate list of leads.

### Screens and behavior

**R15 Contacts filter**: a status filter (All, Leads, Qualified, Customers), each with a count. It works together with search.
