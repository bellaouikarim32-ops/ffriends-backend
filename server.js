require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(
  cors({
    origin: [
      process.env.FRONTEND_URL || "*",
      "http://localhost:3000",
      "http://127.0.0.1:5500",
      "http://localhost:5500",
    ],
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ─── MongoDB Connection ───────────────────────────────────────────────────────
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/ffriends";

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ─── Product Schema ───────────────────────────────────────────────────────────
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "اسم المنتج مطلوب"],
      trim: true,
    },
    price: {
      type: String,
      required: [true, "سعر المنتج مطلوب"],
      trim: true,
    },
    image: {
      type: String,
      required: [true, "رابط صورة المنتج مطلوب"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "تصنيف المنتج مطلوب"],
      enum: ["watches", "jewelry", "bags", "perfumes"],
    },
    featured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Product = mongoose.model("Product", productSchema);

// ─── Admin Auth Middleware ────────────────────────────────────────────────────
const adminAuth = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const password = authHeader && authHeader.split(" ")[1];
  if (password !== (process.env.ADMIN_PASSWORD || "ffriends2024")) {
    return res.status(401).json({ error: "غير مصرح" });
  }
  next();
};

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get("/", (req, res) => {
  res.json({
    message: "F Friends API is running ✨",
    version: "1.0.0",
    status: "online",
  });
});

// GET /products — fetch all products (with optional category filter)
app.get("/products", async (req, res) => {
  try {
    const { category, search } = req.query;
    let filter = {};

    if (category && category !== "all") {
      filter.category = category;
    }

    if (search) {
      filter.name = { $regex: search, $options: "i" };
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, count: products.length, data: products });
  } catch (err) {
    res.status(500).json({ success: false, error: "خطأ في جلب المنتجات" });
  }
});

// GET /products/:id — fetch single product
app.get("/products/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, error: "المنتج غير موجود" });
    }
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(500).json({ success: false, error: "خطأ في جلب المنتج" });
  }
});

// POST /products — add new product (admin only)
app.post("/products", adminAuth, async (req, res) => {
  try {
    const { name, price, image, category, featured } = req.body;

    if (!name || !price || !image || !category) {
      return res.status(400).json({
        success: false,
        error: "جميع الحقول مطلوبة: الاسم، السعر، الصورة، التصنيف",
      });
    }

    const product = new Product({ name, price, image, category, featured });
    await product.save();

    res.status(201).json({
      success: true,
      message: "تم إضافة المنتج بنجاح",
      data: product,
    });
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({ success: false, error: err.message });
    }
    res.status(500).json({ success: false, error: "خطأ في إضافة المنتج" });
  }
});

// PUT /products/:id — update product (admin only)
app.put("/products/:id", adminAuth, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) {
      return res.status(404).json({ success: false, error: "المنتج غير موجود" });
    }
    res.json({ success: true, message: "تم تحديث المنتج", data: product });
  } catch (err) {
    res.status(500).json({ success: false, error: "خطأ في تحديث المنتج" });
  }
});

// DELETE /products/:id — delete product (admin only)
app.delete("/products/:id", adminAuth, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, error: "المنتج غير موجود" });
    }
    res.json({ success: true, message: "تم حذف المنتج بنجاح" });
  } catch (err) {
    res.status(500).json({ success: false, error: "خطأ في حذف المنتج" });
  }
});

// POST /seed — seed demo products (remove in production)
app.post("/seed", adminAuth, async (req, res) => {
  try {
    await Product.deleteMany({});
    const demoProducts = [
      {
        name: "ساعة رولكس ديتونا",
        price: "85,000 ريال",
        image: "https://images.unsplash.com/photo-1547996160-81dfa63595aa?w=600",
        category: "watches",
        featured: true,
      },
      {
        name: "ساعة أوميغا سيماستر",
        price: "42,000 ريال",
        image: "https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=600",
        category: "watches",
      },
      {
        name: "ساعة باتيك فيليب",
        price: "120,000 ريال",
        image: "https://images.unsplash.com/photo-1614164185128-e4ec99c436d7?w=600",
        category: "watches",
        featured: true,
      },
      {
        name: "عقد ألماس بلاتين",
        price: "55,000 ريال",
        image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=600",
        category: "jewelry",
        featured: true,
      },
      {
        name: "خاتم الماس ذهب أبيض",
        price: "28,000 ريال",
        image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=600",
        category: "jewelry",
      },
      {
        name: "سوار ذهب 18 قيراط",
        price: "18,500 ريال",
        image: "https://images.unsplash.com/photo-1573408301185-9519f94816b5?w=600",
        category: "jewelry",
      },
      {
        name: "حقيبة هيرميس بيركين",
        price: "95,000 ريال",
        image: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600",
        category: "bags",
        featured: true,
      },
      {
        name: "حقيبة شانيل كلاسيك",
        price: "48,000 ريال",
        image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600",
        category: "bags",
      },
      {
        name: "حقيبة لويس فيتون نيفرفول",
        price: "35,000 ريال",
        image: "https://images.unsplash.com/photo-1591561954557-26941169b49e?w=600",
        category: "bags",
      },
      {
        name: "عطر أود ملكي",
        price: "3,200 ريال",
        image: "https://images.unsplash.com/photo-1541643600914-78b084683702?w=600",
        category: "perfumes",
        featured: true,
      },
      {
        name: "عطر شانيل نمبر 5",
        price: "2,800 ريال",
        image: "https://images.unsplash.com/photo-1594035910387-fea47794261f?w=600",
        category: "perfumes",
      },
      {
        name: "عطر رجالي ديور سوفاج",
        price: "1,900 ريال",
        image: "https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=600",
        category: "perfumes",
      },
    ];

    await Product.insertMany(demoProducts);
    res.json({ success: true, message: `تم إضافة ${demoProducts.length} منتج تجريبي` });
  } catch (err) {
    res.status(500).json({ success: false, error: "خطأ في إضافة البيانات التجريبية" });
  }
});

// ─── 404 Handler ──────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "المسار غير موجود" });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 F Friends API running on port ${PORT}`);
  console.log(`📦 Environment: ${process.env.NODE_ENV || "development"}`);
});
