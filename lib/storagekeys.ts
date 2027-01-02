export const STORAGE_KEYS = {
  STOREFRONT_DESIGN: "bebo_masr_design_studio_v1",
  DESIGNER_CONFIG: "bebo_masr_designer_v1",
  CART: "bebo_masr_cart_v1",
  INTRO_SEEN: "bebo_masr_intro_seen_v1",
  OWNER_PANEL_UI: "bebo_masr_owner_panel_ui_v1",
  WAREHOUSE_STOCK: "bebo_masr_warehouse_stock_v1",
  STOCK_MOVEMENTS: "bebo_masr_stock_movements_v1",
  SECTIONS: "bebo_masr_store_sections_v1",
  PRODUCTS: "bebo_masr_store_products_v1",
  TARGET_RULES: "bebo_masr_target_commission_rules_v1",
  SALES_RETURNS: "bebo_masr_sales_returns_v1",
  WORK_SESSIONS: "bebo_masr_work_sessions_v1",
} as const;

export const STORAGE_EVENTS = {
  STOREFRONT_DESIGN_UPDATED: "design-ext-updated",
  DESIGNER_CONFIG_UPDATED: "designer-updated",
  OWNER_PANEL_UI_UPDATED: "owner-panel-ui-updated",
  WAREHOUSE_STOCK_UPDATED: "inventory-updated",
  STOCK_MOVEMENTS_UPDATED: "stock-movements-updated",
  SECTIONS_UPDATED: "store-sections-updated",
  PRODUCTS_UPDATED: "store-updated",
} as const;
