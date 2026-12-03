window.DISPATCH_DATA = {
  "metadata": {
    "checkedDate": "2026-12-03",
    "referenceVersion": "1.1.5024",
    "provenance": "ローカルのゲーム内テーブルと実装を読み取り、公開されているv1.1.5024資料と照合",
    "formula": "基準契約数/日 × 1契約の個数 × (100 + 累積数量ボーナス)/100",
    "versionNote": "インストール済みゲームデータのスナップショット。別バージョン・MOD・進行状況による差はゲーム内表示で確認してください。",
    "evidenceTables": [
      "DT_SupplyContract",
      "DT_License",
      "DT_Improvements"
    ],
    "sources": [
      {
        "title": "ゲームv1.1.5024の認定一覧（照合資料）",
        "url": "https://alchemyfactoryrecipes.com/tech#licenses"
      },
      {
        "title": "契約の基準数量（旧スキル制資料・基準値のみ照合）",
        "url": "https://alchemy-factory-codex.com/ja/contracts-calculator/"
      }
    ]
  },
  "contracts": [
    {
      "key": "Bandage",
      "itemId": "Bandage",
      "name": "包帯",
      "unitsPerContract": 50,
      "baseContractsPerDay": 16,
      "baseDailyUnits": 800,
      "unlockStage": 0,
      "evidenceOffset": 454
    },
    {
      "key": "GloomSpores",
      "itemId": "Gloom Spores",
      "name": "幽暗胞子",
      "unitsPerContract": 50,
      "baseContractsPerDay": 32,
      "baseDailyUnits": 1600,
      "unlockStage": 1,
      "evidenceOffset": 494
    },
    {
      "key": "PocketWatch",
      "itemId": "Pocket Watch",
      "name": "懐中時計",
      "unitsPerContract": 20,
      "baseContractsPerDay": 48,
      "baseDailyUnits": 960,
      "unlockStage": 2,
      "evidenceOffset": 534
    },
    {
      "key": "Catalyst2",
      "itemId": "Fertile Catalyst",
      "name": "豊穣の触媒",
      "unitsPerContract": 20,
      "baseContractsPerDay": 60,
      "baseDailyUnits": 1200,
      "unlockStage": 3,
      "evidenceOffset": 574
    },
    {
      "key": "SilverAmulet",
      "itemId": "Silver Amulet",
      "name": "銀の護符",
      "unitsPerContract": 10,
      "baseContractsPerDay": 48,
      "baseDailyUnits": 480,
      "unlockStage": 4,
      "evidenceOffset": 614
    },
    {
      "key": "MoonlitSoap",
      "itemId": "Moonlit Soap",
      "name": "月光石鹸",
      "unitsPerContract": 10,
      "baseContractsPerDay": 8,
      "baseDailyUnits": 80,
      "unlockStage": 5,
      "evidenceOffset": 654
    }
  ],
  "licenses": [
    {
      "stage": 1,
      "id": "SupplierLicense1",
      "name": "認定メーカー",
      "requiredItem": "包帯",
      "requiredTotalUnits": 2000,
      "unlocks": "幽暗胞子",
      "amountBonusPoints": 60,
      "cumulativeBonusPoints": 60,
      "multiplierPercent": 160,
      "evidenceOffset": 7861
    },
    {
      "stage": 2,
      "id": "SupplierLicense2",
      "name": "ギルド認定メーカー",
      "requiredItem": "幽暗胞子",
      "requiredTotalUnits": 4000,
      "unlocks": "懐中時計",
      "amountBonusPoints": 60,
      "cumulativeBonusPoints": 120,
      "multiplierPercent": 220,
      "evidenceOffset": 7996
    },
    {
      "stage": 3,
      "id": "SupplierLicense3",
      "name": "宮廷認定メーカー",
      "requiredItem": "懐中時計",
      "requiredTotalUnits": 2400,
      "unlocks": "豊穣の触媒",
      "amountBonusPoints": 60,
      "cumulativeBonusPoints": 180,
      "multiplierPercent": 280,
      "evidenceOffset": 8128
    },
    {
      "stage": 4,
      "id": "SupplierLicense4",
      "name": "皇家御用達メーカー",
      "requiredItem": "豊穣の触媒",
      "requiredTotalUnits": 3200,
      "unlocks": "銀の護符",
      "amountBonusPoints": 60,
      "cumulativeBonusPoints": 240,
      "multiplierPercent": 340,
      "evidenceOffset": 8260
    },
    {
      "stage": 5,
      "id": "SupplierLicense5",
      "name": "皇家独占指定メーカー",
      "requiredItem": "銀の護符",
      "requiredTotalUnits": 1200,
      "unlocks": "月光石鹸",
      "amountBonusPoints": 60,
      "cumulativeBonusPoints": 300,
      "multiplierPercent": 400,
      "evidenceOffset": 8392
    }
  ]
};
