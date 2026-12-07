/** Shorter names for the generated API types. Never edit schema.d.ts by hand. */
import type { components } from "./schema";

type S = components["schemas"];

export type Meta = S["Meta"];
export type Stage = S["DealOut"]["stage"];
export type Status = S["ContactOut"]["status"];
export type ActivityType = S["ActivityOut"]["type"];

export type Organization = S["OrganizationOut"];
export type OrganizationDetail = S["OrganizationDetail"];
export type OrganizationCreate = S["OrganizationCreate"];
export type OrganizationDeleteImpact = S["OrganizationDeleteImpact"];

export type Contact = S["ContactOut"];
export type ContactDetail = S["ContactDetail"];
export type ContactCreate = S["ContactCreate"];
export type ContactDeleteImpact = S["ContactDeleteImpact"];

export type Deal = S["DealOut"];
export type DealDetail = S["DealDetail"];
export type DealCreate = S["DealCreate"];
export type DealUpdate = S["DealUpdate"];
export type DealMove = S["DealMove"];
export type DealDeleteImpact = S["DealDeleteImpact"];

export type Activity = S["ActivityOut"];
export type ActivityCreate = S["ActivityCreate"];
export type ActivityUpdate = S["ActivityUpdate"];
export type StageChangeUpdate = S["StageChangeUpdate"];

export type TimelineEntry = S["TimelineEntry"];
export type Ref = S["Ref"];
export type UserRef = S["UserRef"];
export type Me = S["Me"];

export type SearchResults = S["SearchResults"];
export type SearchOrganization = S["SearchOrganization"];
export type SearchContact = S["SearchContact"];
export type SearchDeal = S["SearchDeal"];

export type Dashboard = S["Dashboard"];
export type FollowUp = S["FollowUp"];
