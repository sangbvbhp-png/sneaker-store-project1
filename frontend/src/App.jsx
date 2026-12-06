import { useEffect, useState } from 'react';
import axios from 'axios';
import AdminDashboard from './AdminDashboard';

function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Tìm kiếm & Lọc đa tầng (Danh mục + Thương hiệu + Giá)
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [detailProduct, setDetailProduct] = useState(null);

  // State Tài khoản (Auth)
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('sneaker_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('sneaker_token') || '');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
  });

  // State Lịch sử đơn hàng & Chế độ xem Admin
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);
  const [myOrders, setMyOrders] = useState([]);
  const [isAdminView, setIsAdminView] = useState(false);

  // State form đặt hàng
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName(user.full_name || '');
      setCustomerPhone(user.phone || '');
      setShippingAddress(user.address || '');
    }
  }, [user]);

  const fetchProducts = () => {
    axios.get('http://localhost:5000/api/products')
      .then((res) => {
        setProducts(res.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Lỗi gọi API:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    try {
      if (authMode === 'register') {
        const res = await axios.post('http://localhost:5000/api/auth/register', authForm);
        alert(res.data.message);
        setAuthMode('login');
      } else {
        const res = await axios.post('http://localhost:5000/api/auth/login', {
          email: authForm.email,
          password: authForm.password,
        });
        setToken(res.data.token);
        setUser(res.data.user);
        localStorage.setItem('sneaker_token', res.data.token);
        localStorage.setItem('sneaker_user', JSON.stringify(res.data.user));
        setIsAuthModalOpen(false);
        setAuthForm({ full_name: '', email: '', password: '', phone: '', address: '' });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xác thực xảy ra!');
    }
  };

  const handleLogout = () => {
    setUser(null);
    setToken('');
    setIsAdminView(false);
    localStorage.removeItem('sneaker_token');
    localStorage.removeItem('sneaker_user');
    setCustomerName('');
    setCustomerPhone('');
    setShippingAddress('');
  };

  const handleOpenMyOrders = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/orders/my-orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMyOrders(res.data);
      setIsOrdersModalOpen(true);
    } catch (err) {
      alert('Không thể tải lịch sử đơn hàng. Vui lòng đăng nhập lại!');
    }
  };

  // Danh sách danh mục và thương hiệu tự động
  const categories = ['All', 'Bóng đá', 'Chạy bộ', 'Bóng rổ', 'Sneaker'];
  const brands = ['All', ...new Set(products.map((p) => p.brand))];

  const filteredProducts = products
    .filter((item) => {
      const matchName = item.name.toLowerCase().includes(searchTerm.toLowerCase());
      const itemCategory = item.category || 'Sneaker';
      const matchCategory = selectedCategory === 'All' || itemCategory === selectedCategory;
      const matchBrand = selectedBrand === 'All' || item.brand === selectedBrand;
      return matchName && matchCategory && matchBrand;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price-desc') return Number(b.price) - Number(a.price);
      return b.id - a.id;
    });

  const handleSelectSize = (productId, size) => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: size }));
  };

  const handleAddToCart = (product) => {
    const size = selectedSizes[product.id];
    if (!size) {
      alert('Vui lòng chọn size giày trước khi thêm vào giỏ!');
      return;
    }

    const sizeObj = product.sizes.find((s) => s.size === size);
    const maxStock = sizeObj ? sizeObj.stock : 0;

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex(
        (item) => item.product_id === product.id && item.size === size
      );

      if (existingIndex > -1) {
        const currentQty = prevCart[existingIndex].quantity;
        if (currentQty + 1 > maxStock) {
          alert(`Size ${size} chỉ còn tối đa ${maxStock} đôi trong kho!`);
          return prevCart;
        }
        const updated = [...prevCart];
        updated[existingIndex].quantity += 1;
        return updated;
      }

      return [
        ...prevCart,
        {
          product_id: product.id,
          name: product.name,
          brand: product.brand,
          price: Number(product.price),
          image: product.image,
          size,
          quantity: 1,
          maxStock,
        },
      ];
    });

    setDetailProduct(null);
    setIsCartOpen(true);
  };

  const updateQuantity = (index, delta) => {
    setCart((prev) => {
      const updated = [...prev];
      const newQty = updated[index].quantity + delta;
      if (newQty <= 0) {
        updated.splice(index, 1);
      } else if (newQty <= updated[index].maxStock) {
        updated[index].quantity = newQty;
      } else {
        alert(`Kho chỉ còn ${updated[index].maxStock} đôi cho size này!`);
      }
      return updated;
    });
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);
    try {
      const res = await axios.post('http://localhost:5000/api/orders', {
        user_id: user ? user.id : null,
        customer_name: customerName,
        customer_phone: customerPhone,
        shipping_address: shippingAddress,
        items: cart,
      });

      alert(`🎉 ${res.data.message} Mã đơn hàng của bạn là #${res.data.orderId}`);
      setCart([]);
      setIsCartOpen(false);
      fetchProducts();
    } catch (err) {
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi đặt hàng!');
    } finally {
      setSubmitting(false);
    }
  };

  // Hàm cuộn xuống khu vực sản phẩm và chọn danh mục nhanh từ Banner
  const jumpToCategory = (cat) => {
    setSelectedCategory(cat);
    setSelectedBrand('All');
    const el = document.getElementById('products');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-between relative">
      <div>
        {/* Thanh điều hướng (Navbar) */}
        <header className="bg-zinc-950 text-white py-4 px-6 md:px-10 flex justify-between items-center shadow-lg sticky top-0 z-20">
          <div
            onClick={() => {
              setIsAdminView(false);
              setSelectedCategory('All');
              setSelectedBrand('All');
            }}
            className="flex items-center space-x-2 cursor-pointer"
          >
            <span className="bg-red-600 text-white font-black px-2 py-0.5 rounded text-lg">S</span>
            <h1 className="text-xl md:text-2xl font-extrabold tracking-wider">SPORT & SNEAKER</h1>
          </div>

          {/* Menu danh mục nhanh trên thanh điều hướng */}
          {!isAdminView && (
            <div className="hidden lg:flex items-center space-x-6 text-sm font-medium text-gray-300">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => jumpToCategory(cat)}
                  className={`hover:text-white transition cursor-pointer ${
                    selectedCategory === cat ? 'text-white font-bold underline underline-offset-8' : ''
                  }`}
                >
                  {cat === 'All' ? 'Tất cả giày' : `Giày ${cat}`}
                </button>
              ))}
            </div>
          )}

          <nav className="flex items-center space-x-4 text-sm font-medium">
            {user ? (
              <div className="flex items-center space-x-3">
                {user.role === 'admin' && (
                  <button
                    onClick={() => setIsAdminView(!isAdminView)}
                    className="bg-yellow-400 text-black px-3 py-1.5 rounded-full text-xs font-bold hover:bg-yellow-300 transition cursor-pointer"
                  >
                    {isAdminView ? 'Xem Cửa hàng' : 'Trang Quản trị'}
                  </button>
                )}
                <button
                  onClick={handleOpenMyOrders}
                  className="hover:text-gray-300 hidden sm:inline cursor-pointer"
                >
                  Đơn hàng
                </button>
                <span className="text-gray-300 text-xs bg-zinc-800 px-3 py-1.5 rounded-full hidden md:inline">
                  Chào, <strong className="text-white">{user.full_name}</strong>
                </span>
                <button
                  onClick={handleLogout}
                  className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                >
                  Thoát
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setAuthMode('login');
                  setIsAuthModalOpen(true);
                }}
                className="hover:text-gray-300 cursor-pointer"
              >
                Đăng nhập
              </button>
            )}

            <button
              onClick={() => setIsCartOpen(true)}
              className="bg-white text-black px-4 py-2 rounded-full font-bold hover:bg-gray-200 transition cursor-pointer flex items-center gap-1.5"
            >
              <span>Giỏ hàng</span>
              <span className="bg-red-600 text-white text-xs px-2 py-0.5 rounded-full">{totalItems}</span>
            </button>
          </nav>
        </header>

        {/* Chuyển đổi giữa Trang Quản trị Admin và Trang Cửa hàng */}
        {isAdminView && user?.role === 'admin' ? (
          <AdminDashboard
            token={token}
            products={products}
            onRefreshProducts={fetchProducts}
            onBackToShop={() => setIsAdminView(false)}
          />
        ) : (
          <>
            {/* HERO BANNER */}
            <section className="relative bg-zinc-900 text-white overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&w=1600&q=80"
                alt="Hero Banner"
                className="w-full h-[380px] md:h-[440px] object-cover opacity-40"
              />
              <div className="absolute inset-0 max-w-6xl mx-auto px-6 flex flex-col justify-center">
                <span className="inline-block bg-red-600 text-white text-xs font-bold uppercase tracking-widest px-3 py-1 rounded w-fit mb-4">
                  Bộ sưu tập 2026
                </span>
                <h2 className="text-3xl md:text-5xl font-black max-w-2xl leading-tight">
                  BỨT PHÁ TỐC ĐỘ TRÊN SÂN CỎ & ĐƯỜNG PHỐ
                </h2>
                <p className="text-gray-200 text-sm md:text-base max-w-xl mt-4">
                  Đầy đủ các dòng giày Bóng đá chính hãng, Chạy bộ chuyên nghiệp, Bóng rổ và Sneaker thời trang từ Nike, Adidas, Puma, Jordan.
                </p>
                <div className="flex flex-wrap gap-3 mt-6">
                  <button
                    onClick={() => jumpToCategory('Bóng đá')}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold px-6 py-3 rounded-lg text-sm transition cursor-pointer"
                  >
                    Khám phá Giày Bóng Đá
                  </button>
                  <button
                    onClick={() => jumpToCategory('All')}
                    className="bg-white hover:bg-gray-100 text-black font-bold px-6 py-3 rounded-lg text-sm transition cursor-pointer"
                  >
                    Xem tất cả sản phẩm
                  </button>
                </div>
              </div>
            </section>

            {/* THANH CAM KẾT DỊCH VỤ */}
            <section className="bg-white border-b">
              <div className="max-w-6xl mx-auto py-5 px-6 grid grid-cols-2 md:grid-cols-4 gap-4 text-center md:text-left">
                <div className="flex flex-col md:flex-row items-center gap-3">
                  <span className="text-2xl">🚚</span>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 uppercase">Giao hàng toàn quốc</h4>
                    <p className="text-xs text-gray-500">Nhận hàng kiểm tra trước thanh toán</p>
                  </div>
                </div>
                <div className="flex flex-col md:flex-row items-center gap-3">
                  <span className="text-2xl">🛡️</span>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 uppercase">Cam kết chính hãng</h4>
                    <p className="text-xs text-gray-500">Đền bù 200% nếu phát hiện hàng giả</p>
                  </div>
                </div>
                <div className="flex flex-col md:flex-row items-center gap-3">
                  <span className="text-2xl">🔄</span>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 uppercase">Đổi size trong 7 ngày</h4>
                    <p className="text-xs text-gray-500">Hỗ trợ đổi size nhanh chóng nếu chật</p>
                  </div>
                </div>
                <div className="flex flex-col md:flex-row items-center gap-3">
                  <span className="text-2xl">⚽</span>
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 uppercase">Đa dạng bộ môn</h4>
                    <p className="text-xs text-gray-500">Bóng đá, Chạy bộ, Bóng rổ, Sneaker</p>
                  </div>
                </div>
              </div>
            </section>

            {/* DANH SÁCH SẢN PHẨM & BỘ LỌC KÉP */}
            <main id="products" className="max-w-6xl mx-auto py-10 px-6">
              {/* Tabs chọn Danh mục lớn */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-4 mb-6">
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                      }`}
                    >
                      {cat === 'All' ? 'Tất cả danh mục' : `Giày ${cat}`}
                    </button>
                  ))}
                </div>

                {/* Ô tìm kiếm & Sắp xếp */}
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    placeholder="Tìm tên giày..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="px-4 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-black"
                  />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-black cursor-pointer"
                  >
                    <option value="newest">Mới nhất</option>
                    <option value="price-asc">Giá: Thấp đến Cao</option>
                    <option value="price-desc">Giá: Cao đến Thấp</option>
                  </select>
                </div>
              </div>

              {/* Thanh lọc theo Hãng */}
              <div className="flex items-center flex-wrap gap-2 mb-8">
                <span className="text-xs font-bold text-gray-500 uppercase mr-2">Thương hiệu:</span>
                {brands.map((brand) => (
                  <button
                    key={brand}
                    onClick={() => setSelectedBrand(brand)}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                      selectedBrand === brand
                        ? 'bg-black text-white'
                        : 'bg-white text-gray-700 border border-gray-300 hover:border-black'
                    }`}
                  >
                    {brand === 'All' ? 'Tất cả hãng' : brand}
                  </button>
                ))}
              </div>

              {loading ? (
                <p className="text-gray-500">Đang tải danh sách giày...</p>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white rounded-xl p-12 text-center border">
                  <p className="text-gray-500 font-medium">Không tìm thấy mẫu giày nào phù hợp với bộ lọc hiện tại.</p>
                  <button
                    onClick={() => {
                      setSelectedCategory('All');
                      setSelectedBrand('All');
                      setSearchTerm('');
                    }}
                    className="mt-4 bg-black text-white text-xs px-4 py-2 rounded-lg cursor-pointer"
                  >
                    Xóa bộ lọc
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {filteredProducts.map((item) => {
                    const currentSelectedSize = selectedSizes[item.id];
                    return (
                      <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-xl transition duration-300 overflow-hidden flex flex-col">
                        <div
                          onClick={() => setDetailProduct(item)}
                          className="cursor-pointer overflow-hidden group relative"
                        >
                          <img
                            src={item.image || 'https://placehold.co/400x300?text=Sneaker'}
                            alt={item.name}
                            className="w-full h-52 object-cover bg-gray-200 group-hover:scale-105 transition duration-300"
                          />
                          {/* Nhãn danh mục góc ảnh */}
                          <span className="absolute top-3 left-3 bg-black/75 backdrop-blur-xs text-white text-[11px] font-bold px-2.5 py-1 rounded">
                            {item.category || 'Sneaker'}
                          </span>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <span className="text-xs uppercase font-bold text-red-600">{item.brand}</span>
                            <h3
                              onClick={() => setDetailProduct(item)}
                              className="text-base font-bold text-gray-900 mt-0.5 line-clamp-1 cursor-pointer hover:underline"
                            >
                              {item.name}
                            </h3>
                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{item.description}</p>

                            <div className="mt-3">
                              <span className="text-xs font-medium text-gray-600 block mb-1.5">Chọn size:</span>
                              <div className="flex flex-wrap gap-1.5">
                                {item.sizes && item.sizes.map((s) => {
                                  const outOfStock = s.stock <= 0;
                                  const isSelected = currentSelectedSize === s.size;
                                  return (
                                    <button
                                      key={s.id}
                                      disabled={outOfStock}
                                      onClick={() => handleSelectSize(item.id, s.size)}
                                      title={outOfStock ? 'Hết hàng' : `Còn ${s.stock} đôi`}
                                      className={`px-2.5 py-1 text-xs rounded border font-medium transition ${
                                        outOfStock
                                          ? 'bg-gray-100 text-gray-300 border-gray-200 cursor-not-allowed line-through'
                                          : isSelected
                                          ? 'bg-black text-white border-black cursor-pointer'
                                          : 'bg-white text-gray-700 border-gray-300 hover:border-black cursor-pointer'
                                      }`}
                                    >
                                      {s.size}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                            <span className="text-base font-extrabold text-gray-900">
                              {Number(item.price).toLocaleString('vi-VN')} đ
                            </span>
                            <button
                              onClick={() => handleAddToCart(item)}
                              className="bg-black text-white text-xs font-semibold px-3 py-2 rounded-lg hover:bg-red-600 transition cursor-pointer"
                            >
                              Thêm vào giỏ
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </main>
          </>
        )}
      </div>

      {/* FOOTER */}
      <footer className="bg-zinc-950 text-gray-400 py-10 px-6 mt-12 border-t border-zinc-800">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <h4 className="text-white font-extrabold text-lg tracking-wider mb-3">SPORT & SNEAKER</h4>
            <p className="text-xs leading-relaxed">
              Hệ thống phân phối giày bóng đá, giày chạy bộ, bóng rổ và sneaker chính hãng. Đồ án Project 1 - Khoa học Máy tính (HUST).
            </p>
          </div>
          <div>
            <h4 className="text-white font-bold uppercase text-xs tracking-wider mb-3">Danh mục nổi bật</h4>
            <ul className="space-y-2 text-xs">
              <li><button onClick={() => jumpToCategory('Bóng đá')} className="hover:text-white cursor-pointer">Giày Bóng Đá Sân Cỏ</button></li>
              <li><button onClick={() => jumpToCategory('Chạy bộ')} className="hover:text-white cursor-pointer">Giày Chạy Bộ Marathon</button></li>
              <li><button onClick={() => jumpToCategory('Bóng rổ')} className="hover:text-white cursor-pointer">Giày Bóng Rổ</button></li>
              <li><button onClick={() => jumpToCategory('Sneaker')} className="hover:text-white cursor-pointer">Sneaker Thời Trang</button></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold uppercase text-xs tracking-wider mb-3">Liên hệ & Hỗ trợ</h4>
            <p className="text-xs">Địa chỉ: Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội</p>
            <p className="text-xs mt-1">Hotline: 1900 2026 (8:00 - 22:00)</p>
            <p className="text-xs mt-1">Email: support@sportsneaker.vn</p>
          </div>
        </div>
      </footer>

      {/* Modal Đăng nhập / Đăng ký */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setIsAuthModalOpen(false)}
              className="absolute top-4 right-4 text-gray-500 hover:text-black font-bold cursor-pointer"
            >
              ✕
            </button>

            <div className="flex border-b mb-5">
              <button
                onClick={() => setAuthMode('login')}
                className={`flex-1 pb-2.5 text-sm font-bold border-b-2 cursor-pointer ${
                  authMode === 'login' ? 'border-black text-black' : 'border-transparent text-gray-400'
                }`}
              >
                Đăng nhập
              </button>
              <button
                onClick={() => setAuthMode('register')}
                className={`flex-1 pb-2.5 text-sm font-bold border-b-2 cursor-pointer ${
                  authMode === 'register' ? 'border-black text-black' : 'border-transparent text-gray-400'
                }`}
              >
                Đăng ký tài khoản
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === 'register' && (
                <input
                  type="text"
                  required
                  placeholder="Họ và tên *"
                  value={authForm.full_name}
                  onChange={(e) => setAuthForm({ ...authForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              )}
              <input
                type="email"
                required
                placeholder="Email *"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
              <input
                type="password"
                required
                placeholder="Mật khẩu *"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
              {authMode === 'register' && (
                <>
                  <input
                    type="tel"
                    placeholder="Số điện thoại"
                    value={authForm.phone}
                    onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Địa chỉ mặc định"
                    value={authForm.address}
                    onChange={(e) => setAuthForm({ ...authForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </>
              )}

              <button
                type="submit"
                className="w-full bg-black text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-800 transition cursor-pointer mt-2"
              >
                {authMode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lịch sử đơn hàng */}
      {isOrdersModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-5 border-b flex justify-between items-center">
              <h3 className="text-lg font-bold">Lịch sử đơn hàng của bạn</h3>
              <button
                onClick={() => setIsOrdersModalOpen(false)}
                className="text-gray-500 hover:text-black font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {myOrders.length === 0 ? (
                <p className="text-center text-gray-500 py-6">Bạn chưa có đơn hàng nào.</p>
              ) : (
                myOrders.map((order) => (
                  <div key={order.id} className="border rounded-xl p-4 bg-gray-50">
                    <div className="flex justify-between items-center border-b pb-2 mb-2">
                      <span className="font-bold text-sm">Đơn hàng #{order.id}</span>
                      <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-semibold">
                        {order.status}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex justify-between text-xs text-gray-700">
                          <span>{item.name} (Size {item.size}) x{item.quantity}</span>
                          <span className="font-semibold">
                            {(item.unit_price * item.quantity).toLocaleString('vi-VN')} đ
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 pt-2 border-t flex justify-between text-sm font-bold">
                      <span>Tổng tiền:</span>
                      <span className="text-red-600">{Number(order.total_amount).toLocaleString('vi-VN')} đ</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Chi tiết sản phẩm */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2 relative">
            <button
              onClick={() => setDetailProduct(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center font-bold cursor-pointer"
            >
              ✕
            </button>
            <img
              src={detailProduct.image}
              alt={detailProduct.name}
              className="w-full h-72 md:h-full object-cover bg-gray-100"
            />
            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-bold text-red-600">{detailProduct.brand}</span>
                  <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-medium">
                    {detailProduct.category || 'Sneaker'}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mt-1">{detailProduct.name}</h3>
                <p className="text-xl font-bold text-gray-900 mt-2">
                  {Number(detailProduct.price).toLocaleString('vi-VN')} đ
                </p>
                <p className="text-sm text-gray-600 mt-3 leading-relaxed">{detailProduct.description}</p>

                <div className="mt-5">
                  <span className="text-xs font-semibold text-gray-700 block mb-2">Chọn size (số lượng còn):</span>
                  <div className="flex flex-wrap gap-2">
                    {detailProduct.sizes.map((s) => {
                      const outOfStock = s.stock <= 0;
                      const isSelected = selectedSizes[detailProduct.id] === s.size;
                      return (
                        <button
                          key={s.id}
                          disabled={outOfStock}
                          onClick={() => handleSelectSize(detailProduct.id, s.size)}
                          className={`px-3 py-1.5 text-xs rounded-lg border font-medium transition ${
                            outOfStock
                              ? 'bg-gray-100 text-gray-300 border-gray-200 cursor-not-allowed line-through'
                              : isSelected
                              ? 'bg-black text-white border-black cursor-pointer'
                              : 'bg-white text-gray-700 border-gray-300 hover:border-black cursor-pointer'
                          }`}
                        >
                          {s.size} ({s.stock})
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleAddToCart(detailProduct)}
                className="mt-6 w-full bg-black text-white py-3 rounded-xl font-semibold hover:bg-red-600 transition cursor-pointer"
              >
                Thêm vào giỏ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ngăn kéo Giỏ hàng & Thanh toán (Drawer) */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
            <div className="p-5 border-b flex justify-between items-center">
              <h3 className="text-lg font-bold">Giỏ hàng của bạn ({totalItems})</h3>
              <button
                onClick={() => setIsCartOpen(false)}
                className="text-gray-500 hover:text-black text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <p className="text-center text-gray-500 mt-10">Giỏ hàng đang trống.</p>
              ) : (
                cart.map((item, idx) => (
                  <div key={`${item.product_id}-${item.size}`} className="flex gap-3 border-b pb-3">
                    <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded" />
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-gray-800">{item.name}</h4>
                      <p className="text-xs text-gray-500">Size: {item.size}</p>
                      <p className="text-sm font-semibold text-red-600 mt-1">
                        {(item.price * item.quantity).toLocaleString('vi-VN')} đ
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => updateQuantity(idx, -1)}
                        className="w-6 h-6 bg-gray-200 rounded text-sm font-bold hover:bg-gray-300 cursor-pointer"
                      >
                        -
                      </button>
                      <span className="text-sm font-medium w-4 text-center">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(idx, 1)}
                        className="w-6 h-6 bg-gray-200 rounded text-sm font-bold hover:bg-gray-300 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <form onSubmit={handleCheckout} className="p-5 border-t bg-gray-50 space-y-3">
                <div className="flex justify-between text-base font-bold">
                  <span>Tổng thanh toán:</span>
                  <span className="text-red-600">{totalPrice.toLocaleString('vi-VN')} đ</span>
                </div>

                <input
                  type="text"
                  required
                  placeholder="Họ và tên người nhận"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                />
                <input
                  type="tel"
                  required
                  placeholder="Số điện thoại"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Địa chỉ giao hàng chi tiết"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-black text-white py-2.5 rounded-lg font-semibold hover:bg-gray-800 transition cursor-pointer disabled:bg-gray-400"
                >
                  {submitting ? 'Đang xử lý...' : 'Xác nhận đặt hàng'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;