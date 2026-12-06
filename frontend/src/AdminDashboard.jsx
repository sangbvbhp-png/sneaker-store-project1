import { useEffect, useState } from 'react';
import axios from 'axios';

export default function AdminDashboard({ token, products, onRefreshProducts, onBackToShop }) {
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'products'
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Form thêm sản phẩm mới (có thêm category)
  const [newProduct, setNewProduct] = useState({
    name: '',
    brand: 'Nike',
    category: 'Bóng đá',
    price: '',
    description: '',
    image: '',
  });
  const [sizeInputs, setSizeInputs] = useState({
    38: 0,
    39: 5,
    40: 10,
    41: 10,
    42: 5,
    43: 0,
  });

  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const fetchAllOrders = () => {
    setLoadingOrders(true);
    axios
      .get('http://localhost:5000/api/admin/orders', authHeaders)
      .then((res) => {
        setOrders(res.data);
        setLoadingOrders(false);
      })
      .catch((err) => {
        console.error(err);
        setLoadingOrders(false);
      });
  };

  useEffect(() => {
    fetchAllOrders();
  }, []);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await axios.put(
        `http://localhost:5000/api/admin/orders/${orderId}/status`,
        { status: newStatus },
        authHeaders
      );
      fetchAllOrders();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi cập nhật trạng thái!');
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    const sizesArray = Object.entries(sizeInputs)
      .map(([size, stock]) => ({ size: Number(size), stock: Number(stock) }))
      .filter((s) => s.stock > 0);

    if (sizesArray.length === 0) {
      alert('Vui lòng nhập số lượng tồn kho cho ít nhất 1 size!');
      return;
    }

    try {
      const res = await axios.post(
        'http://localhost:5000/api/admin/products',
        { ...newProduct, price: Number(newProduct.price), sizes: sizesArray },
        authHeaders
      );
      alert(res.data.message);
      setNewProduct({ name: '', brand: 'Nike', category: 'Bóng đá', price: '', description: '', image: '' });
      onRefreshProducts();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi thêm sản phẩm!');
    }
  };

  const handleUpdateStock = async (productId, size, currentStock) => {
    const input = prompt(`Nhập số lượng tồn kho mới cho Size ${size}:`, currentStock);
    if (input === null) return;
    const newStock = Number(input);
    if (isNaN(newStock) || newStock < 0) {
      alert('Số lượng không hợp lệ!');
      return;
    }

    try {
      await axios.put(
        `http://localhost:5000/api/admin/products/${productId}/stock`,
        { size, stock: newStock },
        authHeaders
      );
      onRefreshProducts();
    } catch (err) {
      alert('Lỗi cập nhật kho!');
    }
  };

  const handleDeleteProduct = async (productId, name) => {
    if (!window.confirm(`Bạn có chắc muốn xóa "${name}" không?`)) return;
    try {
      await axios.delete(`http://localhost:5000/api/admin/products/${productId}`, authHeaders);
      onRefreshProducts();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể xóa sản phẩm!');
    }
  };

  const totalRevenue = orders
    .filter((o) => o.status !== 'Đã hủy')
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  return (
    <div className="max-w-6xl mx-auto py-8 px-6">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Bảng điều khiển Quản trị (Admin)</h2>
          <p className="text-sm text-gray-500">Quản lý đơn hàng, sản phẩm và tồn kho cửa hàng giày thể thao</p>
        </div>
        <button
          onClick={onBackToShop}
          className="bg-gray-800 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-black cursor-pointer"
        >
          ← Quay lại cửa hàng
        </button>
      </div>

      {/* 3 Thẻ thống kê tổng quan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white p-5 rounded-xl shadow-sm border">
          <span className="text-xs font-semibold text-gray-400 uppercase">Tổng doanh thu (tạm tính)</span>
          <p className="text-2xl font-bold text-green-600 mt-1">{totalRevenue.toLocaleString('vi-VN')} đ</p>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border">
          <span className="text-xs font-semibold text-gray-400 uppercase">Tổng số đơn hàng</span>
          <p className="text-2xl font-bold text-gray-900 mt-1">{orders.length} đơn</p>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border">
          <span className="text-xs font-semibold text-gray-400 uppercase">Mẫu giày đang kinh doanh</span>
          <p className="text-2xl font-bold text-blue-600 mt-1">{products.length} mẫu</p>
        </div>
      </div>

      {/* Tabs chuyển đổi */}
      <div className="flex border-b mb-6 space-x-6">
        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 text-sm font-bold border-b-2 cursor-pointer ${
            activeTab === 'orders' ? 'border-black text-black' : 'border-transparent text-gray-400'
          }`}
        >
          Quản lý Đơn hàng ({orders.length})
        </button>
        <button
          onClick={() => setActiveTab('products')}
          className={`pb-3 text-sm font-bold border-b-2 cursor-pointer ${
            activeTab === 'products' ? 'border-black text-black' : 'border-transparent text-gray-400'
          }`}
        >
          Quản lý Sản phẩm & Kho ({products.length})
        </button>
      </div>

      {/* TAB 1: QUẢN LÝ ĐƠN HÀNG */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          {loadingOrders ? (
            <p className="p-6 text-gray-500">Đang tải danh sách đơn hàng...</p>
          ) : orders.length === 0 ? (
            <p className="p-6 text-gray-500">Chưa có đơn hàng nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b text-xs uppercase text-gray-500">
                    <th className="p-4">Mã đơn</th>
                    <th className="p-4">Khách hàng</th>
                    <th className="p-4">Sản phẩm đặt</th>
                    <th className="p-4">Tổng tiền</th>
                    <th className="p-4">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50">
                      <td className="p-4 font-bold">#{order.id}</td>
                      <td className="p-4">
                        <p className="font-semibold text-gray-900">{order.customer_name}</p>
                        <p className="text-xs text-gray-500">{order.customer_phone}</p>
                        <p className="text-xs text-gray-500">{order.shipping_address}</p>
                      </td>
                      <td className="p-4 space-y-1">
                        {order.items.map((item) => (
                          <div key={item.id} className="text-xs">
                            • {item.name} (Size {item.size}) <strong>x{item.quantity}</strong>
                          </div>
                        ))}
                      </td>
                      <td className="p-4 font-bold text-red-600">
                        {Number(order.total_amount).toLocaleString('vi-VN')} đ
                      </td>
                      <td className="p-4">
                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          className="border rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-white cursor-pointer"
                        >
                          <option value="Chờ xác nhận">Chờ xác nhận</option>
                          <option value="Đang giao">Đang giao</option>
                          <option value="Đã giao">Đã giao</option>
                          <option value="Đã hủy">Đã hủy</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUẢN LÝ SẢN PHẨM & KHO */}
      {activeTab === 'products' && (
        <div className="space-y-8">
          <form onSubmit={handleCreateProduct} className="bg-white p-6 rounded-xl shadow-sm border space-y-4">
            <h3 className="text-base font-bold text-gray-900">+ Thêm mẫu giày mới</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input
                type="text"
                required
                placeholder="Tên giày (VD: Nike Mercurial...)"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                className="px-3 py-2 text-sm border rounded-lg"
              />
              <select
                value={newProduct.category}
                onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                className="px-3 py-2 text-sm border rounded-lg bg-white cursor-pointer"
              >
                <option value="Bóng đá">Danh mục: Bóng đá</option>
                <option value="Chạy bộ">Danh mục: Chạy bộ</option>
                <option value="Bóng rổ">Danh mục: Bóng rổ</option>
                <option value="Sneaker">Danh mục: Sneaker</option>
              </select>
              <input
                type="text"
                required
                placeholder="Thương hiệu (Nike, Adidas, Puma...)"
                value={newProduct.brand}
                onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                className="px-3 py-2 text-sm border rounded-lg"
              />
              <input
                type="number"
                required
                placeholder="Giá bán (VNĐ)"
                value={newProduct.price}
                onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                className="px-3 py-2 text-sm border rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Link hình ảnh (URL)"
                value={newProduct.image}
                onChange={(e) => setNewProduct({ ...newProduct, image: e.target.value })}
                className="px-3 py-2 text-sm border rounded-lg"
              />
              <input
                type="text"
                placeholder="Mô tả ngắn về đôi giày"
                value={newProduct.description}
                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                className="px-3 py-2 text-sm border rounded-lg"
              />
            </div>

            <div>
              <span className="text-xs font-semibold text-gray-600 block mb-2">
                Số lượng nhập kho theo từng Size:
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {Object.keys(sizeInputs).map((size) => (
                  <div key={size} className="border rounded-lg p-2 bg-gray-50">
                    <label className="text-xs font-bold block text-center mb-1">Size {size}</label>
                    <input
                      type="number"
                      min="0"
                      value={sizeInputs[size]}
                      onChange={(e) => setSizeInputs({ ...sizeInputs, [size]: e.target.value })}
                      className="w-full px-2 py-1 text-xs border rounded bg-white text-center"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="bg-black text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-800 cursor-pointer"
            >
              Lưu sản phẩm vào kho
            </button>
          </form>

          {/* Danh sách sản phẩm hiện có */}
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b text-xs uppercase text-gray-500">
                  <th className="p-4">Sản phẩm</th>
                  <th className="p-4">Danh mục</th>
                  <th className="p-4">Giá bán</th>
                  <th className="p-4">Tồn kho từng Size (Bấm để sửa)</th>
                  <th className="p-4 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y text-sm">
                {products.map((prod) => (
                  <tr key={prod.id} className="hover:bg-gray-50">
                    <td className="p-4 flex items-center gap-3">
                      <img src={prod.image} alt={prod.name} className="w-12 h-12 rounded object-cover" />
                      <div>
                        <p className="font-bold text-gray-900">{prod.name}</p>
                        <p className="text-xs text-gray-400">{prod.brand}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
                        {prod.category || 'Sneaker'}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-red-600">
                      {Number(prod.price).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        {prod.sizes.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => handleUpdateStock(prod.id, s.size, s.stock)}
                            className="px-2 py-1 text-xs bg-gray-100 hover:bg-black hover:text-white rounded border transition cursor-pointer"
                          >
                            Size {s.size}: <strong>{s.stock}</strong>
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleDeleteProduct(prod.id, prod.name)}
                        className="text-xs text-red-600 hover:underline font-semibold cursor-pointer"
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}