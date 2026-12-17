CREATE TYPE "public"."entry_type" AS ENUM('HealthCheck', 'OccupationalHealthcare', 'Hospital');--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('female', 'male', 'other');--> statement-breakpoint
CREATE TABLE "diagnoses" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"latin" text
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"type" "entry_type" NOT NULL,
	"description" text NOT NULL,
	"date" date NOT NULL,
	"specialist" text NOT NULL,
	"created_by" uuid,
	"health_check_rating" integer,
	"employer_name" text,
	"sick_leave_start_date" date,
	"sick_leave_end_date" date,
	"discharge_date" date,
	"discharge_criteria" text,
	CONSTRAINT "entries_health_check_fields" CHECK ("entries"."type" <> 'HealthCheck' OR ("entries"."health_check_rating" IS NOT NULL AND "entries"."health_check_rating" BETWEEN 0 AND 3)),
	CONSTRAINT "entries_occupational_fields" CHECK ("entries"."type" <> 'OccupationalHealthcare' OR "entries"."employer_name" IS NOT NULL),
	CONSTRAINT "entries_sick_leave_pair" CHECK (("entries"."sick_leave_start_date" IS NULL) = ("entries"."sick_leave_end_date" IS NULL)),
	CONSTRAINT "entries_hospital_fields" CHECK ("entries"."type" <> 'Hospital' OR ("entries"."discharge_date" IS NOT NULL AND "entries"."discharge_criteria" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "entry_diagnoses" (
	"entry_id" uuid NOT NULL,
	"diagnosis_code" text NOT NULL,
	CONSTRAINT "entry_diagnoses_entry_id_diagnosis_code_pk" PRIMARY KEY("entry_id","diagnosis_code")
);
--> statement-breakpoint
CREATE TABLE "patients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"date_of_birth" date NOT NULL,
	"ssn" text NOT NULL,
	"gender" "gender" NOT NULL,
	"occupation" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_format" CHECK ("users"."username" ~ '^[A-Za-z0-9_]{3,20}$')
);
--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_diagnoses" ADD CONSTRAINT "entry_diagnoses_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_diagnoses" ADD CONSTRAINT "entry_diagnoses_diagnosis_code_diagnoses_code_fk" FOREIGN KEY ("diagnosis_code") REFERENCES "public"."diagnoses"("code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entries_patient_id_idx" ON "entries" USING btree ("patient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_lower_idx" ON "users" USING btree (lower("username"));--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_idx" ON "users" USING btree (lower("email"));