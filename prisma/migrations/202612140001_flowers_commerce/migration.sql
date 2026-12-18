-- CreateEnum
CREATE TYPE "FlowerOrderStatus" AS ENUM ('REQUESTED', 'CONFIRMED', 'PREPARING', 'DISPATCHED', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FlowerPaymentStatus" AS ENUM ('UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE "FlowerProduct" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameRw" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL,
    "descriptionRw" TEXT NOT NULL DEFAULT '',
    "image" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "occasions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FlowerProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryZone" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "charge" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DeliveryZone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlowerOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "status" "FlowerOrderStatus" NOT NULL DEFAULT 'REQUESTED',
    "paymentStatus" "FlowerPaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "paymentMethod" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "recipientPhone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "zoneName" TEXT NOT NULL,
    "deliveryDate" TEXT NOT NULL,
    "gift" TEXT NOT NULL DEFAULT '',
    "subtotal" INTEGER NOT NULL,
    "deliveryCharge" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FlowerOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlowerOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "FlowerOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlowerOrderUpdate" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" "FlowerOrderStatus" NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FlowerOrderUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlowerBooking" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "occasion" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FlowerBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlowerReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FlowerReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlowerSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FlowerSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlowerArticle" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleRw" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL,
    "bodyRw" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'BLOG',
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FlowerArticle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FlowerProduct_slug_key" ON "FlowerProduct"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryZone_name_key" ON "DeliveryZone"("name");

-- CreateIndex
CREATE INDEX "FlowerOrder_userId_createdAt_idx" ON "FlowerOrder"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "FlowerOrder_status_createdAt_idx" ON "FlowerOrder"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "FlowerOrder_userId_requestKey_key" ON "FlowerOrder"("userId", "requestKey");

-- CreateIndex
CREATE INDEX "FlowerBooking_date_status_idx" ON "FlowerBooking"("date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "FlowerReview_userId_key" ON "FlowerReview"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "FlowerSubscription_userId_kind_key" ON "FlowerSubscription"("userId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "FlowerArticle_slug_key" ON "FlowerArticle"("slug");

-- AddForeignKey
ALTER TABLE "FlowerOrder" ADD CONSTRAINT "FlowerOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlowerOrderItem" ADD CONSTRAINT "FlowerOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "FlowerOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlowerOrderItem" ADD CONSTRAINT "FlowerOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "FlowerProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlowerOrderUpdate" ADD CONSTRAINT "FlowerOrderUpdate_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "FlowerOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlowerBooking" ADD CONSTRAINT "FlowerBooking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlowerReview" ADD CONSTRAINT "FlowerReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlowerSubscription" ADD CONSTRAINT "FlowerSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
