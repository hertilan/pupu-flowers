ALTER TABLE "FlowerProduct" ADD CONSTRAINT "flower_product_nonnegative_stock" CHECK ("stock" >= 0);
ALTER TABLE "FlowerProduct" ADD CONSTRAINT "flower_product_positive_price" CHECK ("price" > 0);
ALTER TABLE "DeliveryZone" ADD CONSTRAINT "delivery_nonnegative_charge" CHECK ("charge" >= 0);
ALTER TABLE "FlowerOrderItem" ADD CONSTRAINT "order_item_quantity" CHECK ("quantity" > 0 AND "quantity" <= 20);
ALTER TABLE "FlowerOrderItem" ADD CONSTRAINT "order_item_price" CHECK ("price" > 0);
ALTER TABLE "FlowerOrder" ADD CONSTRAINT "order_totals" CHECK ("subtotal" >= 0 AND "deliveryCharge" >= 0 AND "total" = "subtotal" + "deliveryCharge");
ALTER TABLE "FlowerReview" ADD CONSTRAINT "review_rating" CHECK ("rating" BETWEEN 1 AND 5);
