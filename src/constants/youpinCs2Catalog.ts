export const YOUPIN_CS2_SOURCE_KEY = "youpin_cs2";
export const YOUPIN_CS2_SOURCE_NAME = "悠悠有品";
export const YOUPIN_CS2_CATEGORY_NAME = "CS2饰品";
export const YOUPIN_CS2_TASK_KEY = "youpin_cs2_price_update";

export type YoupinCs2Kind = "case" | "skin" | "capsule";

export type YoupinCs2CatalogItem = {
  objectName: string;
  variantName: string;
  kind: YoupinCs2Kind;
  marketHashName: string;
};

export const YOUPIN_CS2_CATALOG: YoupinCs2CatalogItem[] = [
  { objectName: "Fever 武器箱", variantName: "原箱", kind: "case", marketHashName: "Fever Case" },
  { objectName: "Gallery 武器箱", variantName: "原箱", kind: "case", marketHashName: "Gallery Case" },
  { objectName: "Kilowatt 武器箱", variantName: "原箱", kind: "case", marketHashName: "Kilowatt Case" },
  { objectName: "Revolution 武器箱", variantName: "原箱", kind: "case", marketHashName: "Revolution Case" },
  { objectName: "梦魇武器箱", variantName: "原箱", kind: "case", marketHashName: "Dreams & Nightmares Case" },
  { objectName: "AK-47 红线", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Redline (Field-Tested)" },
  { objectName: "AK-47 传承", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Inheritance (Field-Tested)" },
  { objectName: "AK-47 石板", variantName: "略有磨损", kind: "skin", marketHashName: "AK-47 | Slate (Minimal Wear)" },
  { objectName: "AWP Duality", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Duality (Field-Tested)" },
  { objectName: "AWP 彩色色散", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Chromatic Aberration (Field-Tested)" },
  { objectName: "M4A1-S 黑莲花", variantName: "久经沙场", kind: "skin", marketHashName: "M4A1-S | Black Lotus (Field-Tested)" },
  { objectName: "USP-S Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "USP-S | Printstream (Field-Tested)" },
  { objectName: "沙漠之鹰 Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "Desert Eagle | Printstream (Field-Tested)" },
  { objectName: "格洛克 水灵", variantName: "久经沙场", kind: "skin", marketHashName: "Glock-18 | Water Elemental (Field-Tested)" },
  { objectName: "Austin 2025 挑战组印花胶囊", variantName: "原盒", kind: "capsule", marketHashName: "Austin 2025 Contenders Sticker Capsule" }
];
