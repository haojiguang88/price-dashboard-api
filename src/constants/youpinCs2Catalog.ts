export const YOUPIN_CS2_SOURCE_KEY = "youpin_cs2";
export const YOUPIN_CS2_SOURCE_NAME = "悠悠有品";
export const YOUPIN_CS2_CATEGORY_NAME = "CS2饰品";
export const YOUPIN_CS2_TASK_KEY = "youpin_cs2_price_update";

export type YoupinCs2Kind = "case" | "skin" | "knife" | "capsule";

export type YoupinCs2CatalogItem = {
  objectName: string;
  variantName: string;
  kind: YoupinCs2Kind;
  marketHashName: string;
  templateId?: string;
  query?: string;
};

export const YOUPIN_CS2_CATALOG: YoupinCs2CatalogItem[] = [
  { objectName: "梦魇武器箱", variantName: "原箱", kind: "case", marketHashName: "Dreams & Nightmares Case", templateId: "101422" },
  { objectName: "Fever 武器箱", variantName: "原箱", kind: "case", marketHashName: "Fever Case", templateId: "110657" },
  { objectName: "Gallery 武器箱", variantName: "原箱", kind: "case", marketHashName: "Gallery Case", templateId: "109499" },
  { objectName: "命悬一线武器箱", variantName: "原箱", kind: "case", marketHashName: "Clutch Case", templateId: "12" },
  { objectName: "AK-47 石板", variantName: "略有磨损", kind: "skin", marketHashName: "AK-47 | Slate (Minimal Wear)", templateId: "53383" },
  { objectName: "AK-47 红线", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Redline (Field-Tested)", templateId: "1414" },
  { objectName: "AK-47 传承", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Inheritance (Field-Tested)", templateId: "108533" },
  { objectName: "USP-S Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "USP-S | Printstream (Field-Tested)", templateId: "102294" },
  { objectName: "沙漠之鹰 Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "Desert Eagle | Printstream (Field-Tested)", templateId: "1644" },
  { objectName: "AK-47 二西莫夫", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Asiimov (Field-Tested)", templateId: "1567" },
  { objectName: "AWP 黑色魅影", variantName: "略有磨损", kind: "skin", marketHashName: "AWP | Neo-Noir (Minimal Wear)", templateId: "527" },
  { objectName: "M4A4 黑色魅影", variantName: "略有磨损", kind: "skin", marketHashName: "M4A4 | Neo-Noir (Minimal Wear)", templateId: "2376" },
  { objectName: "AWP 二西莫夫", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Asiimov (Field-Tested)", templateId: "407" },
  { objectName: "M4A1-S Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "M4A1-S | Printstream (Field-Tested)", templateId: "34833" },
  { objectName: "AK-47 血腥运动", variantName: "略有磨损", kind: "skin", marketHashName: "AK-47 | Bloodsport (Minimal Wear)", templateId: "1572" },
  { objectName: "AK-47 火神", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Vulcan (Field-Tested)", templateId: "862" },
  { objectName: "M4A4 二西莫夫", variantName: "久经沙场", kind: "skin", marketHashName: "M4A4 | Asiimov (Field-Tested)", templateId: "2614" },
  { objectName: "猎杀者匕首", variantName: "原版", kind: "knife", marketHashName: "★ Huntsman Knife", templateId: "49690" },
  { objectName: "短剑", variantName: "原版", kind: "knife", marketHashName: "★ Stiletto Knife", templateId: "2791" },
  { objectName: "刺刀", variantName: "原版", kind: "knife", marketHashName: "★ Bayonet", templateId: "44488", query: "刺刀" }
];

export const YOUPIN_CS2_RETIRED_CATALOG: YoupinCs2CatalogItem[] = [
  { objectName: "Kilowatt 武器箱", variantName: "原箱", kind: "case", marketHashName: "Kilowatt Case" },
  { objectName: "Revolution 武器箱", variantName: "原箱", kind: "case", marketHashName: "Revolution Case" },
  { objectName: "Austin 2025 挑战组印花胶囊", variantName: "原盒", kind: "capsule", marketHashName: "Austin 2025 Contenders Sticker Capsule" },
  { objectName: "AWP Duality", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Duality (Field-Tested)" },
  { objectName: "AWP 彩色色散", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Chromatic Aberration (Field-Tested)" },
  { objectName: "M4A1-S 黑莲花", variantName: "久经沙场", kind: "skin", marketHashName: "M4A1-S | Black Lotus (Field-Tested)" },
  { objectName: "格洛克 水灵", variantName: "久经沙场", kind: "skin", marketHashName: "Glock-18 | Water Elemental (Field-Tested)" }
];

export const YOUPIN_CS2_CATALOG_EXTERNAL_KEYS = YOUPIN_CS2_CATALOG.map((item) => item.marketHashName);
