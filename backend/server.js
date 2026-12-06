const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const { sql, poolPromise } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'sneaker_secret_2026';

// Middleware kiểm tra đăng nhập
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để thực hiện!' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ message: 'Phiên đăng nhập hết hạn hoặc không hợp lệ!' });
  }
};

// Middleware kiểm tra quyền Admin
const verifyAdmin = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Bạn không có quyền Quản trị viên (Admin)!' });
    }
    next();
  });
};

// ==========================================
// 1. API SẢN PHẨM (PUBLIC)
// ==========================================
app.get('/api/products', async (req, res) => {
  try {
    const pool = await poolPromise;
    const productsResult = await pool.request().query('SELECT * FROM Products ORDER BY id DESC');
    const sizesResult = await pool.request().query('SELECT * FROM ProductSizes ORDER BY size ASC');

    const products = productsResult.recordset.map((product) => ({
      ...product,
      sizes: sizesResult.recordset.filter((s) => s.product_id === product.id),
    }));

    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi server khi lấy danh sách sản phẩm' });
  }
});

// ==========================================
// 2. API ĐĂNG KÝ & ĐĂNG NHẬP
// ==========================================
app.post('/api/auth/register', async (req, res) => {
  const { full_name, email, password, phone, address } = req.body;
  if (!full_name || !email || !password) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu!' });
  }

  try {
    const pool = await poolPromise;
    const checkUser = await pool
      .request()
      .input('email', sql.VarChar, email)
      .query('SELECT id FROM Users WHERE email = @email');

    if (checkUser.recordset.length > 0) {
      return res.status(400).json({ message: 'Email này đã được sử dụng!' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    await pool
      .request()
      .input('full_name', sql.NVarChar, full_name)
      .input('email', sql.VarChar, email)
      .input('password_hash', sql.VarChar, password_hash)
      .input('phone', sql.VarChar, phone || '')
      .input('address', sql.NVarChar, address || '')
      .query(`
        INSERT INTO Users (full_name, email, password_hash, phone, address, role)
        VALUES (@full_name, @email, @password_hash, @phone, @address, 'customer')
      `);

    res.status(201).json({ message: 'Đăng ký tài khoản thành công! Hãy đăng nhập ngay.' });
  } catch (err) {
    console.error('Lỗi đăng ký:', err);
    res.status(500).json({ message: 'Lỗi server khi đăng ký tài khoản' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu!' });
  }

  try {
    const pool = await poolPromise;
    const result = await pool
      .request()
      .input('email', sql.VarChar, email)
      .query('SELECT * FROM Users WHERE email = @email');

    const user = result.recordset[0];
    if (!user) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác!' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác!' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Đăng nhập thành công!',
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Lỗi đăng nhập:', err);
    res.status(500).json({ message: 'Lỗi server khi đăng nhập' });
  }
});

// ==========================================
// 3. API ĐẶT HÀNG & LỊCH SỬ ĐƠN HÀNG (USER)
// ==========================================
app.post('/api/orders', async (req, res) => {
  const { user_id, customer_name, customer_phone, shipping_address, items } = req.body;

  if (!customer_name || !customer_phone || !shipping_address || !items || items.length === 0) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ thông tin giao hàng và giỏ hàng!' });
  }

  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();
    const total_amount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const orderReq = new sql.Request(transaction);
    orderReq.input('user_id', sql.Int, user_id || null);
    orderReq.input('customer_name', sql.NVarChar, customer_name);
    orderReq.input('customer_phone', sql.VarChar, customer_phone);
    orderReq.input('shipping_address', sql.NVarChar, shipping_address);
    orderReq.input('total_amount', sql.Decimal(18, 0), total_amount);

    const orderResult = await orderReq.query(`
      INSERT INTO Orders (user_id, customer_name, customer_phone, shipping_address, total_amount)
      OUTPUT INSERTED.id
      VALUES (@user_id, @customer_name, @customer_phone, @shipping_address, @total_amount)
    `);
    const orderId = orderResult.recordset[0].id;

    for (const item of items) {
      const checkReq = new sql.Request(transaction);
      checkReq.input('product_id', sql.Int, item.product_id);
      checkReq.input('size', sql.Int, item.size);
      const stockRes = await checkReq.query(
        'SELECT stock FROM ProductSizes WHERE product_id = @product_id AND size = @size'
      );

      if (stockRes.recordset.length === 0 || stockRes.recordset[0].stock < item.quantity) {
        throw new Error(`Sản phẩm "${item.name}" (Size ${item.size}) không đủ số lượng trong kho!`);
      }

      const detailReq = new sql.Request(transaction);
      detailReq.input('order_id', sql.Int, orderId);
      detailReq.input('product_id', sql.Int, item.product_id);
      detailReq.input('size', sql.Int, item.size);
      detailReq.input('quantity', sql.Int, item.quantity);
      detailReq.input('unit_price', sql.Decimal(18, 0), item.price);

      await detailReq.query(`
        INSERT INTO OrderDetails (order_id, product_id, size, quantity, unit_price)
        VALUES (@order_id, @product_id, @size, @quantity, @unit_price)
      `);

      const updateStockReq = new sql.Request(transaction);
      updateStockReq.input('product_id', sql.Int, item.product_id);
      updateStockReq.input('size', sql.Int, item.size);
      updateStockReq.input('quantity', sql.Int, item.quantity);

      await updateStockReq.query(`
        UPDATE ProductSizes
        SET stock = stock - @quantity
        WHERE product_id = @product_id AND size = @size
      `);
    }

    await transaction.commit();
    res.status(201).json({ message: 'Đặt hàng thành công!', orderId });
  } catch (err) {
    await transaction.rollback();
    console.error('Lỗi đặt hàng:', err.message);
    res.status(400).json({ message: err.message || 'Đặt hàng thất bại' });
  }
});

app.get('/api/orders/my-orders', verifyToken, async (req, res) => {
  try {
    const pool = await poolPromise;
    const ordersRes = await pool
      .request()
      .input('user_id', sql.Int, req.user.id)
      .query('SELECT * FROM Orders WHERE user_id = @user_id ORDER BY created_at DESC');

    const detailsRes = await pool.request().query(`
      SELECT od.*, p.name, p.image
      FROM OrderDetails od
      JOIN Products p ON od.product_id = p.id
    `);

    const orders = ordersRes.recordset.map((order) => ({
      ...order,
      items: detailsRes.recordset.filter((d) => d.order_id === order.id),
    }));

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy lịch sử đơn hàng' });
  }
});

// ==========================================
// 4. API QUẢN TRỊ VIÊN (ADMIN DASHBOARD)
// ==========================================

// Thêm sản phẩm mới kèm danh sách size & tồn kho
app.post('/api/admin/products', verifyAdmin, async (req, res) => {
  const { name, brand, category, price, description, image, sizes } = req.body;
  if (!name || !brand || !price || !sizes || sizes.length === 0) {
    return res.status(400).json({ message: 'Vui lòng nhập tên, hãng, giá và ít nhất 1 size!' });
  }

  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const prodReq = new sql.Request(transaction);
    prodReq.input('name', sql.NVarChar, name);
    prodReq.input('brand', sql.NVarChar, brand);
    prodReq.input('category', sql.NVarChar, category || 'Sneaker');
    prodReq.input('price', sql.Decimal(18, 0), price);
    prodReq.input('description', sql.NVarChar, description || '');
    prodReq.input('image', sql.NVarChar, image || '');

    const prodResult = await prodReq.query(`
      INSERT INTO Products (name, brand, category, price, description, image)
      OUTPUT INSERTED.id
      VALUES (@name, @brand, @category, @price, @description, @image)
    `);
    const productId = prodResult.recordset[0].id;

    for (const s of sizes) {
      if (Number(s.stock) > 0) {
        const sizeReq = new sql.Request(transaction);
        sizeReq.input('product_id', sql.Int, productId);
        sizeReq.input('size', sql.Int, Number(s.size));
        sizeReq.input('stock', sql.Int, Number(s.stock));
        await sizeReq.query(`
          INSERT INTO ProductSizes (product_id, size, stock)
          VALUES (@product_id, @size, @stock)
        `);
      }
    }

    await transaction.commit();
    res.status(201).json({ message: 'Thêm sản phẩm mới thành công!' });
  } catch (err) {
    await transaction.rollback();
    console.error('Lỗi thêm sản phẩm:', err);
    res.status(500).json({ message: 'Lỗi server khi thêm sản phẩm' });
  }
});

// Cập nhật số lượng tồn kho cho 1 size của sản phẩm
app.put('/api/admin/products/:id/stock', verifyAdmin, async (req, res) => {
  const { id } = req.params;
  const { size, stock } = req.body;

  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('product_id', sql.Int, id)
      .input('size', sql.Int, Number(size))
      .input('stock', sql.Int, Number(stock))
      .query(`
        IF EXISTS (SELECT 1 FROM ProductSizes WHERE product_id = @product_id AND size = @size)
          UPDATE ProductSizes SET stock = @stock WHERE product_id = @product_id AND size = @size
        ELSE
          INSERT INTO ProductSizes (product_id, size, stock) VALUES (@product_id, @size, @stock)
      `);

    res.json({ message: 'Cập nhật tồn kho thành công!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi cập nhật tồn kho' });
  }
});

// Xóa sản phẩm
app.delete('/api/admin/products/:id', verifyAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const pool = await poolPromise;
    await pool.request().input('id', sql.Int, id).query('DELETE FROM Products WHERE id = @id');
    res.json({ message: 'Đã xóa sản phẩm!' });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: 'Không thể xóa sản phẩm đã có trong đơn hàng!' });
  }
});

// Lấy toàn bộ đơn hàng cho Admin
app.get('/api/admin/orders', verifyAdmin, async (req, res) => {
  try {
    const pool = await poolPromise;
    const ordersRes = await pool.request().query('SELECT * FROM Orders ORDER BY created_at DESC');
    const detailsRes = await pool.request().query(`
      SELECT od.*, p.name
      FROM OrderDetails od
      JOIN Products p ON od.product_id = p.id
    `);

    const orders = ordersRes.recordset.map((order) => ({
      ...order,
      items: detailsRes.recordset.filter((d) => d.order_id === order.id),
    }));

    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy danh sách đơn hàng' });
  }
});

// Cập nhật trạng thái đơn hàng
app.put('/api/admin/orders/:id/status', verifyAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const pool = await poolPromise;
    await pool
      .request()
      .input('id', sql.Int, id)
      .input('status', sql.NVarChar, status)
      .query('UPDATE Orders SET status = @status WHERE id = @id');

    res.json({ message: 'Đã cập nhật trạng thái đơn hàng!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi cập nhật trạng thái đơn hàng' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});