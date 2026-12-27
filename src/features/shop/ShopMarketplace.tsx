import React, { useState } from 'react';
import {
  Search,
  Laptop,
  Shirt,
  Home,
  Sparkles,
  Activity,
  Star,
  ShoppingBag,
  Bell,
  SlidersHorizontal,
  Plus,
  Check,
  CreditCard,
  X,
  Phone,
  Video,
  Lock,
  UserPlus,
  Clock,
  Camera,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import { ProductItem, CartItem, OrderItem } from '../../types';
import { INITIAL_PRODUCTS } from '../../services/seed/initialData';
import { PaymentService } from '../../services/payments/paymentService';
import { SafeImage } from '../../components/SafeImage';
import aminaAvatar from '../../assets/images/amina_avatar_1790280951312.jpg';
import { friendshipService } from '../../services/user/friendshipService';
import { UserProfile } from '../../types';

interface ShopMarketplaceProps {
  currentUser?: UserProfile | null;
  onStartChatWithSeller: (sellerId: string, sellerName: string) => void;
  onOpenCreateProduct: () => void;
  onStartCallWithSeller?: (
    sellerName: string,
    avatar?: string,
    type?: 'voice' | 'video',
    subtitle?: string
  ) => void;
}

export const ShopMarketplace: React.FC<ShopMarketplaceProps> = ({
  currentUser,
  onStartChatWithSeller,
  onOpenCreateProduct,
  onStartCallWithSeller,
}) => {
  const [products, setProducts] = useState<ProductItem[]>(() => {
    try {
      const saved = localStorage.getItem('zenia_marketplace_products');
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_PRODUCTS;
  });
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<OrderItem | null>(null);
  const [shopToast, setShopToast] = useState<string | null>(null);

  // New Product Listing state
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductCategory, setNewProductCategory] = useState<
    'Beauty' | 'Electronics' | 'Fashion' | 'Home' | 'Other' | 'Sports'
  >('Electronics');
  const [newProductPrice, setNewProductPrice] = useState<number>(45000);
  const [newProductDesc, setNewProductDesc] = useState('');
  const [newProductPhoto, setNewProductPhoto] = useState<string>(
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=80'
  );

  const [, setFriendshipTick] = useState(0);
  React.useEffect(() => {
    const unsub = friendshipService.subscribe(() => setFriendshipTick((t) => t + 1));
    return unsub;
  }, []);

  React.useEffect(() => {
    if (shopToast) {
      const timer = setTimeout(() => setShopToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [shopToast]);

  const categories = [
    { id: 'All', label: 'Zote', icon: Sparkles },
    { id: 'Electronics', label: 'Elektroniki', icon: Laptop },
    { id: 'Fashion', label: 'Mitindo', icon: Shirt },
    { id: 'Home', label: 'Nyumbani', icon: Home },
    { id: 'Beauty', label: 'Urembo', icon: Sparkles },
    { id: 'Sports', label: 'Michezo', icon: Activity },
  ];

  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const addToCart = (product: ProductItem) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const totalCartAmount = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setPaymentProcessing(true);

    try {
      const result = await PaymentService.processPayment({
        amount: totalCartAmount,
        currency: 'TZS',
        description: `Purchase of ${cart.length} item(s) from Zenia Marketplace`,
        paymentMethod: 'mobile_money',
        payerInfo: {
          userId: 'current_user_id',
          name: currentUser?.displayName || 'Mteja wa Zenia',
          phoneNumber: '+255 755 123456',
        },
      });

      if (result.status === 'paid') {
        const newOrder: OrderItem = {
          id: result.transactionId,
          buyerId: 'current_user_id',
          sellerId: cart[0].product.sellerId,
          items: cart.map((c) => ({
            productId: c.product.id,
            productName: c.product.name,
            price: c.product.price,
            quantity: c.quantity,
            imageUrl: c.product.images[0],
          })),
          totalAmount: totalCartAmount,
          currency: 'TZS',
          status: 'paid',
          paymentMethod: 'Mobile Money (M-Pesa)',
          deliveryAddress: 'Plot 42, Ali Hassan Mwinyi Rd, Dar es Salaam',
          createdAt: new Date().toISOString(),
        };
        setOrderSuccess(newOrder);
        setCart([]);
      }
    } catch (err) {
      console.error('Checkout error:', err);
    } finally {
      setPaymentProcessing(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#080B12] text-white flex-1 pb-6 select-none overflow-y-auto overscroll-contain">
      <div className="max-w-6xl mx-auto w-full flex flex-col flex-1 px-4 pt-4 gap-5">
        {shopToast && (
          <div className="px-4 py-2.5 rounded-xl bg-[#0F1420] border border-white/10 text-slate-100 text-xs font-medium shadow-xl flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="truncate">{shopToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setShopToast(null)}
              className="text-slate-400 hover:text-white text-xs ml-2 font-semibold"
              aria-label="Funga"
            >
              ✕
            </button>
          </div>
        )}

        {/* Search Bar & Cart */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tafuta bidhaa..."
              className="w-full bg-[#0F1420] border border-white/[0.07] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500/60 transition-colors"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsAddProductOpen(true)}
            className="min-h-[42px] px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Weka bidhaa mpya"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span className="hidden sm:inline">Weka Bidhaa</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0F1420] border border-white/[0.07] hover:border-white/20 text-slate-200 flex items-center justify-center transition-colors relative shrink-0"
            title="Kikapu"
            aria-label="Kikapu"
          >
            <ShoppingBag className="w-[18px] h-[18px] text-cyan-400" />
            {cart.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-cyan-500 text-[10px] font-bold text-slate-950 flex items-center justify-center tabular-nums">
                {cart.reduce((s, i) => s + i.quantity, 0)}
              </span>
            )}
          </button>
        </div>

        {/* Clean Category Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium shrink-0 transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300 font-semibold'
                    : 'bg-[#0F1420] border-white/[0.06] text-slate-300 hover:text-white hover:border-white/15'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Calm, Refined Promo Card */}
        <div className="rounded-2xl bg-[#0F1420] border border-white/[0.07] p-5 flex items-center justify-between gap-4">
          <div className="max-w-md">
            <p className="text-xs font-medium text-cyan-400 mb-1">Ofa za wiki hii</p>
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight mb-3">
              Punguzo hadi 50% kwenye vifaa vya elektroniki
            </h3>
            <button
              type="button"
              onClick={() => setSelectedCategory('Electronics')}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs sm:text-sm transition-colors"
            >
              Tazama Ofa
            </button>
          </div>

          <SafeImage
            src={aminaAvatar}
            fallbackText="Zenia Soko"
            alt="Soko la Zenia"
            className="hidden sm:block w-28 h-28 object-cover rounded-2xl shrink-0"
          />
        </div>

        {/* Featured Products Heading */}
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-base text-white">Bidhaa Maarufu</h4>
          {selectedCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="text-xs text-cyan-400 hover:underline font-medium"
            >
              Onyesha zote
            </button>
          )}
        </div>

        {/* Responsive Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="rounded-2xl bg-[#0F1420] border border-white/[0.07] p-3 flex flex-col justify-between transition-colors hover:border-white/15 group"
            >
              {/* Image */}
              <div
                onClick={() => setSelectedProduct(product)}
                className="relative aspect-square rounded-xl overflow-hidden bg-[#151B2B] mb-2.5 cursor-pointer"
            >
              <SafeImage
                src={product.images[0]}
                fallbackText={product.name}
                fallbackGradient="from-slate-800 to-indigo-950"
                alt={product.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>

            {/* Info */}
            <div>
              <h5
                onClick={() => setSelectedProduct(product)}
                className="font-bold text-xs text-white truncate cursor-pointer group-hover:text-cyan-300 transition-colors"
              >
                {product.name}
              </h5>
              <p className="font-extrabold text-xs text-slate-200 mt-1">
                {product.currency} {product.price.toLocaleString()}
              </p>
              <div className="flex items-center gap-1 my-1 text-[11px] text-amber-400">
                <Star className="w-3 h-3 fill-amber-400" />
                <span className="font-bold text-[10px]">{product.rating}</span>
                <span className="text-slate-500 text-[10px]">({product.reviewsCount})</span>
              </div>
            </div>

            {/* Add to cart / chat */}
            <div className="mt-2 pt-2 border-t border-white/5 flex items-center gap-1.5">
              <button
                onClick={() => addToCart(product)}
                className="flex-1 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500/20 to-blue-500/20 hover:from-cyan-500/30 border border-cyan-500/30 text-cyan-300 font-bold text-[11px] flex items-center justify-center gap-1 active:scale-95"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
              <button
                onClick={() => onStartChatWithSeller(product.sellerId, product.sellerName)}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs"
                title="Chat with seller"
              >
                💬
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="relative w-full max-w-sm bg-[#0E1322] border border-white/10 rounded-3xl p-5 shadow-2xl">
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-black/50 text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <SafeImage
              src={selectedProduct.images[0]}
              fallbackText={selectedProduct.name}
              fallbackGradient="from-slate-800 to-indigo-950"
              alt={selectedProduct.name}
              className="w-full h-44 object-cover rounded-2xl mb-3"
            />
            <h3 className="font-bold text-base text-white">{selectedProduct.name}</h3>
            <p className="text-xs text-slate-400 mt-1">{selectedProduct.description}</p>
            <div className="my-3 flex items-center justify-between">
              <span className="text-base font-extrabold text-cyan-400">
                {selectedProduct.currency} {selectedProduct.price.toLocaleString()}
              </span>
              <span className="text-xs text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full font-medium">
                In Stock ({selectedProduct.stock})
              </span>
            </div>
            {/* Seller Relationship Card */}
            {(() => {
              const currentUid = currentUser?.id || 'current_user_id';
              const relStatus = friendshipService.getFriendshipStatus(currentUid, selectedProduct.sellerId);
              const isFriend = relStatus === 'friends';
              const isPendingReceived = relStatus === 'pending_received';
              const isPendingSent = relStatus === 'pending_sent';

              return (
                <div className="mb-3 p-3 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Muuzaji: {selectedProduct.sellerName}</span>
                    {isFriend ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold">
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Marafiki (Friends)</span>
                      </span>
                    ) : isPendingReceived ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 text-[10px] font-bold">
                        <UserPlus className="w-3 h-3" />
                        <span>Amekuomba Urafiki</span>
                      </span>
                    ) : isPendingSent ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold">
                        <Clock className="w-3 h-3 text-amber-400" />
                        <span>Ombi Limetumwa</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/30 text-[10px] font-bold">
                        <Lock className="w-3 h-3 text-rose-400" />
                        <span>Si Rafiki Bado</span>
                      </span>
                    )}
                  </div>

                  {!isFriend && (
                    <div className="pt-1.5 flex items-center justify-between gap-2 border-t border-white/5">
                      <span className="text-[11px] text-slate-300">
                        {isPendingReceived
                          ? 'Kubali ombi ili uanze kuchat na kumpigia simu.'
                          : isPendingSent
                          ? 'Inasubiri muuzaji athibitishe ombi lako.'
                          : 'Ili kuchat au kumpigia muuzaji, omba urafiki kwanza.'}
                      </span>
                      {isPendingReceived ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              friendshipService.acceptFriendRequest(currentUid, selectedProduct.sellerId);
                              setShopToast(`Umethibitisha urafiki na ${selectedProduct.sellerName}! Sasa mnaweza kuchati na kupigiana simu.`);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold active:scale-95 transition-all"
                          >
                            Kubali
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              friendshipService.declineFriendRequest(currentUid, selectedProduct.sellerId);
                              setShopToast('Ombi limekataliwa.');
                            }}
                            className="px-2 py-1 rounded-xl bg-white/10 text-slate-300 text-xs font-medium"
                          >
                            Kataa
                          </button>
                        </div>
                      ) : isPendingSent ? (
                        <button
                          type="button"
                          onClick={() => {
                            friendshipService.cancelFriendRequest(currentUid, selectedProduct.sellerId);
                            setShopToast('Umeghairi ombi la urafiki.');
                          }}
                          className="text-[11px] text-slate-400 hover:text-rose-400 underline shrink-0"
                        >
                          Ghairi
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            friendshipService.sendFriendRequest(
                              currentUser || ({ id: currentUid, displayName: 'Mwanachama wa Zenia' } as any),
                              { id: selectedProduct.sellerId, displayName: selectedProduct.sellerName }
                            );
                            setShopToast(`Ombi la urafiki limetumwa kwa ${selectedProduct.sellerName}! Mara tu atakapokubali mtaanza kuchati na kupigiana simu.`);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 text-xs font-black shrink-0 active:scale-95 transition-all flex items-center gap-1 shadow-sm"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Omba Urafiki</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="flex gap-2 mb-2">
              <button
                onClick={() => {
                  addToCart(selectedProduct);
                  setSelectedProduct(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs shadow-md"
              >
                Add to Cart
              </button>
              <button
                onClick={() => {
                  const currentUid = currentUser?.id || 'current_user_id';
                  if (!friendshipService.areFriends(currentUid, selectedProduct.sellerId)) {
                    friendshipService.sendFriendRequest(
                      currentUser || ({ id: currentUid, displayName: 'Mwanachama wa Zenia' } as any),
                      { id: selectedProduct.sellerId, displayName: selectedProduct.sellerName }
                    );
                    setShopToast(
                      `Ili kuchat na ${selectedProduct.sellerName}, mnapaswa kuwa marafiki! Ombi la urafiki limetumwa mara moja.`
                    );
                    return;
                  }
                  onStartChatWithSeller(selectedProduct.sellerId, selectedProduct.sellerName);
                  setSelectedProduct(null);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold active:scale-95 transition-all"
              >
                Chat Seller
              </button>
            </div>

            {/* Direct Call to Seller (Voice & Video) */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5">
              <button
                onClick={() => {
                  const currentUid = currentUser?.id || 'current_user_id';
                  const sName = selectedProduct.sellerName;
                  const sPhoto = selectedProduct.images[0];
                  if (!friendshipService.areFriends(currentUid, selectedProduct.sellerId)) {
                    friendshipService.sendFriendRequest(
                      currentUser || ({ id: currentUid, displayName: 'Mwanachama wa Zenia' } as any),
                      { id: selectedProduct.sellerId, displayName: sName }
                    );
                    setShopToast(`Huwezi kumpigia simu ${sName} kabla hajawa rafiki yako. Ombi la urafiki limetumwa sasa!`);
                    return;
                  }
                  setSelectedProduct(null);
                  onStartCallWithSeller?.(
                    sName,
                    sPhoto,
                    'voice',
                    `Muuzaji wa Sokoni • Bidhaa: ${selectedProduct.name}`
                  );
                }}
                className="py-2 px-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Piga Muuzaji</span>
              </button>

              <button
                onClick={() => {
                  const currentUid = currentUser?.id || 'current_user_id';
                  const sName = selectedProduct.sellerName;
                  const sPhoto = selectedProduct.images[0];
                  if (!friendshipService.areFriends(currentUid, selectedProduct.sellerId)) {
                    friendshipService.sendFriendRequest(
                      currentUser || ({ id: currentUid, displayName: 'Mwanachama wa Zenia' } as any),
                      { id: selectedProduct.sellerId, displayName: sName }
                    );
                    setShopToast(`Huwezi kumpigia video call ${sName} kabla hajawa rafiki yako. Ombi la urafiki limetumwa sasa!`);
                    return;
                  }
                  setSelectedProduct(null);
                  onStartCallWithSeller?.(
                    sName,
                    sPhoto,
                    'video',
                    `Muuzaji wa Sokoni • Bidhaa: ${selectedProduct.name}`
                  );
                }}
                className="py-2 px-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Video Call</span>
              </button>
            </div>
          </div>
        </div>
      )}

      </div>

      {/* Cart Modal */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="relative w-full max-w-sm bg-[#0E1322] border border-white/10 rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-bold text-base text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-cyan-400" />
                Shopping Cart
              </h4>
              <button onClick={() => setIsCartOpen(false)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">Your cart is empty.</p>
            ) : (
              <>
                <div className="space-y-2.5 max-h-48 overflow-y-auto mb-4">
                  {cart.map((item) => (
                    <div
                      key={item.product.id}
                      className="p-2.5 rounded-xl bg-white/5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">{item.product.name}</p>
                        <p className="text-slate-400">Qty: {item.quantity}</p>
                      </div>
                      <span className="font-bold text-cyan-300">
                        {item.product.currency} {(item.product.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-white/10 pt-3 mb-4 flex items-center justify-between text-sm">
                  <span className="text-slate-300 font-medium">Total:</span>
                  <span className="font-black text-cyan-400">
                    TZS {totalCartAmount.toLocaleString()}
                  </span>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={paymentProcessing}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-purple-500 hover:from-cyan-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2"
                >
                  {paymentProcessing ? (
                    <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      Checkout (PaymentService)
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Order Confirmed Modal */}
      {orderSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="w-full max-w-sm bg-[#0E1322] border border-emerald-500/40 rounded-3xl p-6 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>
            <h4 className="text-lg font-bold text-white mb-1">Order Confirmed!</h4>
            <p className="text-xs text-slate-300 mb-4">
              Your order has been paid and dispatched.
            </p>
            <button
              onClick={() => {
                setOrderSuccess(null);
                setIsCartOpen(false);
              }}
              className="w-full py-2.5 rounded-xl bg-white text-slate-950 font-bold text-xs"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}
      {/* Weka Bidhaa Mpya Modal with Native Camera & Gallery Photo Upload */}
      {isAddProductOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-lg bg-[#0F1424] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-base text-white">Weka Bidhaa Sokoni</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddProductOpen(false)}
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newProductName.trim()) return;
                const newProd: ProductItem = {
                  id: `prod_${Date.now()}`,
                  name: newProductName.trim(),
                  price: Number(newProductPrice) || 10000,
                  currency: 'TZS',
                  category: newProductCategory,
                  description: newProductDesc.trim() || 'Bidhaa mpya sokoni ya Zenia.',
                  images: [newProductPhoto || 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=80'],
                  sellerId: currentUser?.id || 'current_user_id',
                  sellerName: currentUser?.displayName || 'Muuzaji wa Zenia',
                  rating: 5.0,
                  reviewsCount: 1,
                  stock: 12,
                  status: 'active',
                  createdAt: new Date().toISOString(),
                };
                const updatedList = [newProd, ...products];
                setProducts(updatedList);
                try {
                  localStorage.setItem('zenia_marketplace_products', JSON.stringify(updatedList));
                } catch (_) {}
                setIsAddProductOpen(false);
                setNewProductName('');
                setNewProductDesc('');
                setShopToast(`"${newProd.name}" imewekwa sokoni kikamilifu! 🛍️✨`);
              }}
              className="flex-1 overflow-y-auto py-3 space-y-4 pr-1"
            >
              {/* Product Photo Upload Section */}
              <div className="p-3.5 rounded-2xl bg-[#141A30] border border-white/5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-cyan-400" />
                    <span>Picha ya Bidhaa</span>
                  </span>
                  <span className="text-[10px] text-cyan-300">Kamera / Simuni</span>
                </div>

                {newProductPhoto && (
                  <div className="relative rounded-xl overflow-hidden bg-black/40 border border-white/10 max-h-44 flex items-center justify-center">
                    <img
                      src={newProductPhoto}
                      alt="Product"
                      className="w-full h-40 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setNewProductPhoto('')}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-rose-500/90 hover:bg-rose-600 text-white shadow-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <label className="p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all">
                    <Camera className="w-4 h-4 text-emerald-400" />
                    <span>📷 Piga Picha</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setNewProductPhoto(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>

                  <label className="p-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all">
                    <ImageIcon className="w-4 h-4 text-cyan-400" />
                    <span>🖼️ Chagua Simuni</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setNewProductPhoto(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Jina la Bidhaa */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Jina la Bidhaa</label>
                <input
                  type="text"
                  required
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  placeholder="Mfano: iPhone 15 Pro, Viatu vya Nike, Mkoba..."
                  className="w-full bg-[#182038] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Bei & Category */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Bei (TZS)</label>
                  <input
                    type="number"
                    required
                    min={500}
                    value={newProductPrice}
                    onChange={(e) => setNewProductPrice(Number(e.target.value))}
                    className="w-full bg-[#182038] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">Kundi (Category)</label>
                  <select
                    value={newProductCategory}
                    onChange={(e) => setNewProductCategory(e.target.value as any)}
                    className="w-full bg-[#182038] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Fashion">Fashion</option>
                    <option value="Home">Home</option>
                    <option value="Beauty">Beauty</option>
                    <option value="Sports">Sports</option>
                  </select>
                </div>
              </div>

              {/* Maelezo */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Maelezo ya Bidhaa</label>
                <textarea
                  rows={3}
                  value={newProductDesc}
                  onChange={(e) => setNewProductDesc(e.target.value)}
                  placeholder="Weka sifa za bidhaa, hali yake (mpya/imetumika), eneo la kuchukulia..."
                  className="w-full bg-[#182038] border border-white/10 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsAddProductOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-300 hover:bg-white/5"
                >
                  Ghairi
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 active:scale-95 transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Chapisha Sokoni</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
