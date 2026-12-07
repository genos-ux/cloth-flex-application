import { Router } from "express";
import authRoute from "./auth/auth.route";
import productRoute from "./products/product.route.ts";
import categoryRoute from "./category/category.route.ts";
import cartRoute from "./carts/cart.route.ts";
import inventoryRoute from "./inventory/inventory.route.ts";
import orderRoute from "./orders/order.route.ts";
import customerRoute from "./customers/customers.route.ts";
import paymentRoute from "./payment/payment.route";

const indexRoute: Router = Router();

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Service health check
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is up and running
 */
indexRoute.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Service is healthy",
    data: {
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
});

indexRoute.use("/auth", authRoute);
indexRoute.use("/products", productRoute);
indexRoute.use("/categories", categoryRoute);
indexRoute.use("/orders", orderRoute);
indexRoute.use("/cart", cartRoute);
indexRoute.use("/inventory", inventoryRoute);
indexRoute.use("/customers", customerRoute);
indexRoute.use("/payments", paymentRoute);


export default indexRoute;