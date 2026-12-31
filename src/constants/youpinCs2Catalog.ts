export const YOUPIN_CS2_SOURCE_KEY = "youpin_cs2";
export const YOUPIN_CS2_SOURCE_NAME = "悠悠有品";
export const YOUPIN_CS2_CATEGORY_NAME = "CS2饰品";
export const YOUPIN_CS2_TASK_KEY = "youpin_cs2_price_update";

export type YoupinCs2Kind = "case" | "skin" | "knife" | "capsule";

export type Cs2SupplyStatus =
  | "rare_discontinued"
  | "active_case_skin"
  | "armory_exchange"
  | "active_drop"
  | "capsule_discontinued";

export const CS2_SUPPLY_LABELS: Record<Cs2SupplyStatus, string> = {
  rare_discontinued: "稀有/绝版",
  active_case_skin: "活跃箱皮肤",
  armory_exchange: "武库可换",
  active_drop: "活跃掉落",
  capsule_discontinued: "停售胶囊"
};

export type YoupinCs2CatalogItem = {
  objectName: string;
  variantName: string;
  kind: YoupinCs2Kind;
  marketHashName: string;
  templateId?: string;
  query?: string;
  supplyStatus: Cs2SupplyStatus;
  sourceCase: string;
};

export const YOUPIN_CS2_CATALOG: YoupinCs2CatalogItem[] = [
  { objectName: "梦魇武器箱", variantName: "原箱", kind: "case", marketHashName: "Dreams & Nightmares Case", templateId: "101422", supplyStatus: "active_drop", sourceCase: "活跃掉落池（蝴蝶刀消耗快）" },
  { objectName: "Fever 武器箱", variantName: "原箱", kind: "case", marketHashName: "Fever Case", templateId: "110657", supplyStatus: "armory_exchange", sourceCase: "武库通行证" },
  { objectName: "Gallery 武器箱", variantName: "原箱", kind: "case", marketHashName: "Gallery Case", templateId: "109499", supplyStatus: "armory_exchange", sourceCase: "武库通行证" },
  { objectName: "命悬一线武器箱", variantName: "原箱", kind: "case", marketHashName: "Clutch Case", templateId: "12", supplyStatus: "rare_discontinued", sourceCase: "稀有掉落池" },
  { objectName: "AK-47 石板", variantName: "略有磨损", kind: "skin", marketHashName: "AK-47 | Slate (Minimal Wear)", templateId: "53383", supplyStatus: "rare_discontinued", sourceCase: "蛇噬稀有箱" },
  { objectName: "AK-47 红线", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Redline (Field-Tested)", templateId: "1414", supplyStatus: "rare_discontinued", sourceCase: "凤凰稀有箱" },
  { objectName: "AK-47 传承", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Inheritance (Field-Tested)", templateId: "108533", supplyStatus: "active_case_skin", sourceCase: "Kilowatt 活跃箱" },
  { objectName: "USP-S Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "USP-S | Printstream (Field-Tested)", templateId: "102294", supplyStatus: "active_case_skin", sourceCase: "反冲活跃箱" },
  { objectName: "沙漠之鹰 Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "Desert Eagle | Printstream (Field-Tested)", templateId: "1644", supplyStatus: "active_case_skin", sourceCase: "裂空活跃箱" },
  { objectName: "AK-47 二西莫夫", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Asiimov (Field-Tested)", templateId: "1567", supplyStatus: "rare_discontinued", sourceCase: "头号特训稀有箱" },
  { objectName: "AWP 黑色魅影", variantName: "略有磨损", kind: "skin", marketHashName: "AWP | Neo-Noir (Minimal Wear)", templateId: "527", supplyStatus: "rare_discontinued", sourceCase: "头号特训稀有箱" },
  { objectName: "M4A4 黑色魅影", variantName: "略有磨损", kind: "skin", marketHashName: "M4A4 | Neo-Noir (Minimal Wear)", templateId: "2376", supplyStatus: "rare_discontinued", sourceCase: "命悬一线稀有箱" },
  { objectName: "AWP 二西莫夫", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Asiimov (Field-Tested)", templateId: "407", supplyStatus: "rare_discontinued", sourceCase: "凤凰稀有箱" },
  { objectName: "M4A1-S Printstream", variantName: "久经沙场", kind: "skin", marketHashName: "M4A1-S | Printstream (Field-Tested)", templateId: "34833", supplyStatus: "rare_discontinued", sourceCase: "狂牙大行动绝版箱" },
  { objectName: "AK-47 血腥运动", variantName: "略有磨损", kind: "skin", marketHashName: "AK-47 | Bloodsport (Minimal Wear)", templateId: "1572", supplyStatus: "rare_discontinued", sourceCase: "光谱稀有箱" },
  { objectName: "AK-47 火神", variantName: "久经沙场", kind: "skin", marketHashName: "AK-47 | Vulcan (Field-Tested)", templateId: "862", supplyStatus: "rare_discontinued", sourceCase: "猎杀者稀有箱" },
  { objectName: "M4A4 二西莫夫", variantName: "久经沙场", kind: "skin", marketHashName: "M4A4 | Asiimov (Field-Tested)", templateId: "2614", supplyStatus: "rare_discontinued", sourceCase: "冬季攻势绝版箱" },
  { objectName: "猎杀者匕首", variantName: "原版", kind: "knife", marketHashName: "★ Huntsman Knife", templateId: "49690", supplyStatus: "rare_discontinued", sourceCase: "猎杀者稀有箱" },
  { objectName: "短剑", variantName: "原版", kind: "knife", marketHashName: "★ Stiletto Knife", templateId: "2791", supplyStatus: "rare_discontinued", sourceCase: "棱彩稀有箱" },
  { objectName: "刺刀", variantName: "原版", kind: "knife", marketHashName: "★ Bayonet", templateId: "44488", query: "刺刀", supplyStatus: "rare_discontinued", sourceCase: "经典老稀有箱" }
];

export const YOUPIN_CS2_RETIRED_CATALOG: YoupinCs2CatalogItem[] = [
  { objectName: "Kilowatt 武器箱", variantName: "原箱", kind: "case", marketHashName: "Kilowatt Case", supplyStatus: "active_drop", sourceCase: "Kilowatt 活跃掉落" },
  { objectName: "Revolution 武器箱", variantName: "原箱", kind: "case", marketHashName: "Revolution Case", supplyStatus: "active_drop", sourceCase: "变革活跃掉落" },
  { objectName: "Austin 2025 挑战组印花胶囊", variantName: "原盒", kind: "capsule", marketHashName: "Austin 2025 Contenders Sticker Capsule", supplyStatus: "capsule_discontinued", sourceCase: "Austin 2025 挑战组" },
  { objectName: "AWP Duality", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Duality (Field-Tested)", supplyStatus: "active_case_skin", sourceCase: "变革活跃箱" },
  { objectName: "AWP 彩色色散", variantName: "久经沙场", kind: "skin", marketHashName: "AWP | Chromatic Aberration (Field-Tested)", supplyStatus: "active_case_skin", sourceCase: "反冲活跃箱" },
  { objectName: "M4A1-S 黑莲花", variantName: "久经沙场", kind: "skin", marketHashName: "M4A1-S | Black Lotus (Field-Tested)", supplyStatus: "active_case_skin", sourceCase: "Kilowatt 活跃箱" },
  { objectName: "格洛克 水灵", variantName: "久经沙场", kind: "skin", marketHashName: "Glock-18 | Water Elemental (Field-Tested)", supplyStatus: "rare_discontinued", sourceCase: "突围稀有箱" }
];

export const YOUPIN_CS2_CATALOG_EXTERNAL_KEYS = YOUPIN_CS2_CATALOG.map((item) => item.marketHashName);
