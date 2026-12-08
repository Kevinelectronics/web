import type { IconType } from "react-icons";
import { FaAws, FaSalesforce } from "react-icons/fa6";
import {
  SiGoogleanalytics,
  SiHubspot,
  SiJira,
  SiMeta,
  SiN8N,
  SiNotion,
  SiPython,
  SiQualtrics,
  SiSap,
  SiZapier,
} from "react-icons/si";
import {
  HiOutlineCircleStack,
  HiOutlineCodeBracket,
  HiOutlineDevicePhoneMobile,
  HiOutlineEnvelope,
  HiOutlineFingerPrint,
  HiOutlineServerStack,
  HiOutlineTableCells,
  HiOutlineUsers,
} from "react-icons/hi2";
import type { Locale } from "@/i18n/routing";
import type { ConsultingServiceId } from "./services";

/**
 * Logos and nodes used by the consulting pages (hero hub, logo strip and the
 * integration diagrams). Brand names stay untranslated; generic nodes carry
 * a label per locale.
 */
export type NodeKey =
  | "sap" | "sapC4c" | "sapCdc" | "sapCommerce" | "sapCpi" | "sapEmarsys" | "sapMarketing"
  | "salesforce" | "sfmc" | "hubspot" | "notion" | "n8n" | "zapier" | "qualtrics"
  | "googleAnalytics" | "meta" | "aws" | "python" | "jira"
  | "sapErp" | "sapDwb"
  | "dataLake" | "api" | "sql" | "email" | "sms" | "coreCrm" | "identity" | "ftp";

type Node = { Icon: IconType; color: string; label: string | Record<Locale, string> };

const SAP = "text-[#0070f2] dark:text-[#4da3ff]";
const SF = "text-[#00a1e0]";
const GENERIC = "text-accent";

export const nodes: Record<NodeKey, Node> = {
  sap: { Icon: SiSap, color: SAP, label: "SAP" },
  sapC4c: { Icon: SiSap, color: SAP, label: "SAP Sales & Service Cloud (C4C)" },
  sapCdc: { Icon: SiSap, color: SAP, label: "SAP Customer Data Cloud" },
  sapCommerce: { Icon: SiSap, color: SAP, label: "SAP Commerce Cloud" },
  sapCpi: { Icon: SiSap, color: SAP, label: "SAP Cloud Integration (CPI)" },
  sapEmarsys: { Icon: SiSap, color: SAP, label: "SAP Emarsys" },
  sapMarketing: { Icon: SiSap, color: SAP, label: "SAP Marketing Cloud" },
  sapErp: { Icon: SiSap, color: SAP, label: "SAP ERP" },
  sapDwb: { Icon: SiSap, color: SAP, label: "SAP Data Workbench" },
  salesforce: { Icon: FaSalesforce, color: SF, label: "Salesforce CRM" },
  sfmc: { Icon: FaSalesforce, color: SF, label: "Salesforce Marketing Cloud" },
  hubspot: { Icon: SiHubspot, color: "text-[#ff7a59]", label: "HubSpot" },
  notion: { Icon: SiNotion, color: "text-ink", label: "Notion" },
  n8n: { Icon: SiN8N, color: "text-[#ea4b71]", label: "n8n" },
  zapier: { Icon: SiZapier, color: "text-[#ff4f00]", label: "Zapier" },
  qualtrics: { Icon: SiQualtrics, color: "text-[#00b4ef]", label: "Qualtrics" },
  googleAnalytics: { Icon: SiGoogleanalytics, color: "text-[#e37400]", label: "Google Analytics" },
  meta: { Icon: SiMeta, color: "text-[#0467df]", label: "Meta" },
  aws: { Icon: FaAws, color: "text-[#ff9900]", label: "AWS" },
  python: { Icon: SiPython, color: "text-[#3776ab]", label: "Python" },
  jira: { Icon: SiJira, color: "text-[#0052cc]", label: "Jira" },
  dataLake: { Icon: HiOutlineCircleStack, color: GENERIC, label: { en: "Data lake", es: "Data lake" } },
  api: { Icon: HiOutlineCodeBracket, color: GENERIC, label: { en: "REST APIs", es: "APIs REST" } },
  sql: { Icon: HiOutlineTableCells, color: GENERIC, label: { en: "SQL", es: "SQL" } },
  sms: { Icon: HiOutlineDevicePhoneMobile, color: GENERIC, label: { en: "SMS (MobileConnect)", es: "SMS (MobileConnect)" } },
  email: { Icon: HiOutlineEnvelope, color: GENERIC, label: { en: "Email & web", es: "Email y web" } },
  coreCrm: { Icon: HiOutlineUsers, color: GENERIC, label: { en: "Core CRM", es: "CRM central" } },
  ftp: { Icon: HiOutlineServerStack, color: GENERIC, label: { en: "FTP file imports", es: "Importaciones por FTP" } },
  identity: { Icon: HiOutlineFingerPrint, color: GENERIC, label: { en: "Customer identity", es: "Identidad del cliente" } },
};

export function nodeLabel(key: NodeKey, locale: Locale): string {
  const { label } = nodes[key];
  return typeof label === "string" ? label : label[locale];
}

/** Hero hub: one platform in the centre, what it connects to around it. */
export const heroHub: Record<ConsultingServiceId, { center: NodeKey; orbit: NodeKey[] }> = {
  martech: {
    center: "coreCrm",
    orbit: ["sfmc", "sapEmarsys", "hubspot", "notion", "n8n", "googleAnalytics"],
  },
  sfmc: {
    center: "sfmc",
    orbit: ["salesforce", "dataLake", "api", "sql", "sms", "email"],
  },
  sapcx: {
    center: "sapC4c",
    orbit: ["sapEmarsys", "sapCdc", "sapCommerce", "sapCpi", "qualtrics", "sapErp"],
  },
};

/** Logo strip under the hero. */
export const platformLogos: Record<ConsultingServiceId, NodeKey[]> = {
  martech: ["sfmc", "sap", "hubspot", "notion", "n8n", "zapier", "googleAnalytics", "meta"],
  sfmc: ["sfmc", "salesforce", "aws", "python", "jira", "sap"],
  sapcx: ["sapEmarsys", "sapC4c", "sapCdc", "sapCommerce", "sapCpi", "sapErp", "qualtrics", "salesforce"],
};

/**
 * Integration case studies (anonymised, from real projects). The text lives
 * in messages under services.consultingCommon.cases.<id>; this is the flow.
 */
export const caseFlows = {
  // SAP CX
  c4cQualtrics: ["qualtrics", "sapCpi", "sapC4c"],
  cdcCommerce: ["sapCommerce", "sapCdc", "sapEmarsys", "coreCrm"],
  c4cCdcEmarsys: ["sapCdc", "sapC4c", "sapEmarsys"],
  c4cRollout: ["sapDwb", "sapC4c", "sapErp"],
  // Salesforce Marketing Cloud
  sfmcDataLake: ["dataLake", "api", "sfmc", "email"],
  sfmcRetail: ["ftp", "sql", "sfmc", "api"],
  sfToC4c: ["salesforce", "python", "sapC4c"],
  // Marketing automation (lifecycle and campaigns)
  mktCommerce: ["sapCommerce", "googleAnalytics", "sapMarketing", "email"],
  insuranceGoLive: ["coreCrm", "sapMarketing", "email", "sapEmarsys"],
  energyOps: ["api", "sapMarketing", "sql", "email"],
} satisfies Record<string, NodeKey[]>;

export type CaseId = keyof typeof caseFlows;

/** Each page tells its own cases: no case repeats across pages. */
export const pageCases: Record<ConsultingServiceId, CaseId[]> = {
  martech: ["mktCommerce", "insuranceGoLive", "energyOps"],
  sfmc: ["sfmcDataLake", "sfmcRetail", "sfToC4c"],
  sapcx: ["c4cRollout", "c4cQualtrics", "cdcCommerce", "c4cCdcEmarsys"],
};
