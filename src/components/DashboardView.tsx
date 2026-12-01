import { useEffect, useState } from 'react';
import {
  Bookmark,
  CreditCard,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import {
  computeBuildOriginalUnitPrice,
  computeBuildUnitPrice,
  formatINR,
} from '../../shared/catalog';
import type {
  CustomBuildConfig,
  Order,
  Product,
  UserProfile,
} from '../../shared/types';
import { api } from '../lib/api';
import { ProductVisual } from './ProductVisual';

interface DashboardViewProps {
  user: UserProfile | null;
  orders: Order[];
  products: Product[];
  flashActive?: boolean;
  onAuthenticated: (token: string | null, user: UserProfile) => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => Promise<void>;
  onTrackOrder: (orderNumber: string) => void;
  onAddBuildToBag: (config: CustomBuildConfig) => void;
  onDemoLogin: () => Promise<void>;
}

type DashboardTab = 'profile' | 'addresses' | 'orders' | 'saved' | 'payments';

export function DashboardView({
  user,
  orders,
  products,
  flashActive = true,
  onAuthenticated,
  onUserUpdated,
  onLogout,
  onTrackOrder,
  onAddBuildToBag,
  onDemoLogin,
}: DashboardViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<DashboardTab>('profile');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Profile form state
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [monogram, setMonogram] = useState(user?.preferredMonogram ?? '');
  const [material, setMaterial] = useState(user?.preferredMaterial ?? 'Forest Pine & Brushed Brass');
  const [orderAlerts, setOrderAlerts] = useState(user?.orderAlerts ?? true);

  // New address form
  const [addrLabel, setAddrLabel] = useState('');
  const [addrFullName, setAddrFullName] = useState(user?.name ?? '');
  const [addrPhone, setAddrPhone] = useState(user?.phone ?? '');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPostal, setAddrPostal] = useState('');

  // New payment method label
  const [pmType, setPmType] = useState<'card' | 'upi' | 'wallet'>('upi');
  const [pmLabel, setPmLabel] = useState('');
  const [pmDetail, setPmDetail] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone);
    setMonogram(user.preferredMonogram);
    setMaterial(user.preferredMaterial);
    setOrderAlerts(user.orderAlerts);
    setAddrFullName(user.name);
    setAddrPhone(user.phone);
  }, [user?.id]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res =
        authMode === 'register'
          ? await api.register(authName, authEmail, authPassword)
          : await api.login(authEmail, authPassword);
      onAuthenticated(res.token, res.user);
      setName(res.user.name);
      setPhone(res.user.phone);
      setMonogram(res.user.preferredMonogram);
      setMaterial(res.user.preferredMaterial);
      setOrderAlerts(res.user.orderAlerts);
      setAddrFullName(res.user.name);
      setAddrPhone(res.user.phone);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await api.updateProfile({
        name,
        phone,
        preferredMonogram: monogram,
        preferredMaterial: material,
        orderAlerts,
      });
      onUserUpdated(res.user);
      setStatusMsg('Customer profile & customization defaults saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await api.addAddress({
        label: addrLabel || 'Home',
        fullName: addrFullName || user?.name || '',
        phone: addrPhone || user?.phone || '',
        street: addrStreet,
        city: addrCity,
        state: addrState,
        postalCode: addrPostal,
        country: 'India',
        isDefault: false,
      });
      onUserUpdated(res.user);
      setAddrLabel('');
      setAddrStreet('');
      setAddrCity('');
      setAddrState('');
      setAddrPostal('');
      setStatusMsg('Shipping address added to your profile.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add address.');
    }
  }

  async function handleAddPaymentMethod(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await api.addPaymentMethod({
        type: pmType,
        label: pmLabel,
        detail: pmDetail,
      });
      onUserUpdated(res.user);
      setPmLabel('');
      setPmDetail('');
      setStatusMsg('Digital payment method saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save payment method.');
    }
  }

  if (!user) {
    return (
      <section className="max-w-[1320px] mx-auto px-6 py-14">
        <div className="max-w-lg mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#5C5953]">
              Personalized Customer Portal
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
              {authMode === 'login' ? 'Sign in to your Dashboard' : 'Create Customer Profile'}
            </h1>
            <p className="text-sm text-[#5C5953] mt-1.5">
              Manage your custom monogram defaults, shipping addresses, digital payment methods, and live order telemetry.
            </p>
          </div>

          <div className="flex p-1 bg-[#F3F1EC] rounded-lg">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                authMode === 'login' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5953]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                authMode === 'register' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5953]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">Email Address</label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                Password (min 8 characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] transition-colors cursor-pointer"
            >
              {authLoading
                ? 'Authenticating...'
                : authMode === 'login'
                  ? 'Sign In'
                  : 'Create Customer Profile'}
            </button>
          </form>

          <div className="pt-5 border-t border-[#E5E1D8] space-y-2.5">
            <p className="text-xs text-[#5C5953]">
              Want to inspect a populated customer dashboard with live orders immediately?
            </p>
            <button
              type="button"
              onClick={onDemoLogin}
              className="w-full py-2.5 rounded-lg border border-[#E5E1D8] bg-[#F3F1EC] text-xs font-medium text-[#141413] hover:bg-[#EAE6DC] transition-colors cursor-pointer"
            >
              Continue as Demo Customer (Maya Lin)
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1320px] mx-auto px-6 py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E1D8] pb-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#5C5953]">
            Personalized Customer Dashboard
          </p>
          <h1 className="text-3xl font-semibold text-[#141413] mt-1">
            Welcome back, {user.name}
          </h1>
          <p className="text-xs text-[#5C5953] mt-1">
            {user.email} · Preferred Stamp:{' '}
            <span className="font-mono text-[#141413]">{user.preferredMonogram || 'None'}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-4 py-2 rounded-lg border border-[#E5E1D8] bg-white text-xs font-medium text-[#141413] hover:bg-[#F3F1EC] inline-flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
          <p className="text-xs text-[#5C5953]">Total Orders</p>
          <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
            {orders.length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
          <p className="text-xs text-[#5C5953]">Active Commissions</p>
          <p className="text-2xl font-mono font-semibold tabular-nums text-[#1E4D3B] mt-1">
            {orders.filter((o) => o.stage !== 'delivered').length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
          <p className="text-xs text-[#5C5953]">Saved Custom Builds</p>
          <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413] mt-1">
            {user.savedBuilds.length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white border border-[#E5E1D8]">
          <p className="text-xs text-[#5C5953]">Payment Policy</p>
          <p className="text-sm font-medium text-[#141413] mt-2">Online Digital Only</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white border border-[#E5E1D8] rounded-xl p-2 space-y-1">
          {[
            { id: 'profile' as const, label: 'Profile & Preferences', icon: User },
            { id: 'orders' as const, label: `Orders & Tracking (${orders.length})`, icon: Package },
            { id: 'addresses' as const, label: `Saved Addresses (${user.addresses.length})`, icon: MapPin },
            { id: 'saved' as const, label: `Saved Builds (${user.savedBuilds.length})`, icon: Bookmark },
            { id: 'payments' as const, label: 'Digital Payment Methods', icon: CreditCard },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setStatusMsg(null);
                  setErrorMsg(null);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E4D3B] text-[#FAF9F6]'
                    : 'text-[#5C5953] hover:text-[#141413] hover:bg-[#F3F1EC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {statusMsg && (
            <div className="p-3.5 rounded-xl bg-[#1E4D3B]/10 border border-[#1E4D3B]/30 text-xs text-[#1E4D3B] font-medium">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div>
                <h2 className="text-lg font-semibold text-[#141413]">
                  Customer Profile & Craft Defaults
                </h2>
                <p className="text-xs text-[#5C5953] mt-1">
                  Your preferred monogram automatically pre-fills whenever you customize AirBuds, chargers, or protective cases.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] text-sm focus:outline-none focus:border-[#1E4D3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Default Monogram Stamp (Max 8 chars)
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={monogram}
                    onChange={(e) =>
                      setMonogram(e.target.value.toUpperCase().replace(/[^A-Z0-9.\-& ]/g, ''))
                    }
                    placeholder="M.L."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] text-sm font-mono uppercase focus:outline-none focus:border-[#1E4D3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1">
                    Preferred Workshop Finish
                  </label>
                  <select
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E1D8] text-sm bg-white focus:outline-none focus:border-[#1E4D3B]"
                  >
                    <option value="Forest Pine & Brushed Brass">Forest Pine & Brushed Brass</option>
                    <option value="Walnut & Cognac Bridle">Walnut & Cognac Bridle</option>
                    <option value="Bone Ceramic & Brushed Brass">Bone Ceramic & Brushed Brass</option>
                    <option value="Obsidian Leather & Gunmetal">Obsidian Leather & Gunmetal</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#141413] cursor-pointer">
                <input
                  type="checkbox"
                  checked={orderAlerts}
                  onChange={(e) => setOrderAlerts(e.target.checked)}
                  className="rounded border-[#E5E1D8] accent-[#1E4D3B]"
                />
                <span>Receive real-time crafting and transit status updates</span>
              </label>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-sm font-medium hover:bg-[#173D2E] cursor-pointer"
              >
                Save Profile Changes
              </button>
            </form>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-white border border-[#E5E1D8] rounded-xl p-8 text-center">
                  <p className="text-sm font-medium text-[#141413]">No orders placed yet.</p>
                  <p className="text-xs text-[#5C5953] mt-1">
                    Customize an item from the collection and complete online checkout to track it here.
                  </p>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E1D8] pb-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#5C5953]">
                          <span className="font-mono font-semibold text-sm text-[#141413]">
                            {order.orderNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {new Date(order.createdAt).toLocaleDateString()}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#1E4D3B] font-medium">
                            Paid ({order.paymentBrandLabel})
                          </span>
                        </div>
                        <p className="text-xs text-[#5C5953] mt-1">
                          Stage:{' '}
                          <span className="font-medium text-[#141413]">
                            {order.timeline.find((t) => t.stage === order.stage)?.title}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold tabular-nums text-base text-[#141413]">
                          {formatINR(order.total)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onTrackOrder(order.orderNumber)}
                          className="px-4 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-xs font-medium hover:bg-[#173D2E] cursor-pointer"
                        >
                          Live Track
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {order.items.map((item, idx) => (
                        <div key={`${item.productId}-${idx}`} className="text-xs">
                          <p className="font-medium text-[#141413]">
                            {item.quantity}x {item.productName}
                          </p>
                          <p className="text-[#5C5953]">
                            {item.finishName} · {item.deviceOption}
                            {item.engraving ? ` · Stamp ${item.engraving}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {user.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white border border-[#E5E1D8] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#141413]">{addr.label}</span>
                        {addr.isDefault && (
                          <span className="text-[#1E4D3B] font-medium">Default Address</span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#141413] mt-2">{addr.fullName}</p>
                      <p className="text-xs text-[#5C5953] mt-1">
                        {addr.street}, {addr.city}, {addr.state} {addr.postalCode}
                      </p>
                      <p className="text-xs text-[#5C5953] mt-0.5">{addr.phone}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#E5E1D8] text-xs">
                      {!addr.isDefault ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.setDefaultAddress(addr.id);
                            onUserUpdated(res.user);
                          }}
                          className="text-[#1E4D3B] font-medium hover:underline cursor-pointer"
                        >
                          Set as Default
                        </button>
                      ) : (
                        <span className="text-[#5C5953]">Primary delivery</span>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await api.deleteAddress(addr.id);
                          onUserUpdated(res.user);
                        }}
                        className="text-[#5C5953] hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-4"
              >
                <h3 className="text-sm font-semibold text-[#141413] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#1E4D3B]" />
                  <span>Add Shipping Address</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Label (e.g. Studio, Home)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Recipient Name"
                    value={addrFullName}
                    onChange={(e) => setAddrFullName(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Phone"
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Street Address"
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="State"
                      value={addrState}
                      onChange={(e) => setAddrState(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Postal Code"
                      value={addrPostal}
                      onChange={(e) => setAddrPostal(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-xs font-medium hover:bg-[#173D2E] cursor-pointer"
                >
                  Save Address
                </button>
              </form>
            </div>
          )}

          {tab === 'saved' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {user.savedBuilds.length === 0 ? (
                <div className="sm:col-span-2 bg-white border border-[#E5E1D8] rounded-xl p-8 text-center text-sm text-[#5C5953]">
                  No saved custom builds yet. Open any product customizer and click Save Build.
                </div>
              ) : (
                user.savedBuilds.map((build) => {
                  const product = products.find((p) => p.id === build.productId);
                  if (!product) return null;
                  const finish = product.finishes.find((f) => f.id === build.finishId) ?? product.finishes[0]!;
                  const originalPrice = computeBuildOriginalUnitPrice(
                    product,
                    finish.id,
                    build.engraving,
                    build.giftWrap
                  );
                  const unitPrice = computeBuildUnitPrice(
                    product,
                    finish.id,
                    build.engraving,
                    build.giftWrap,
                    flashActive
                  );
                  return (
                    <div
                      key={build.id}
                      className="bg-white border border-[#E5E1D8] rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3]">
                        <ProductVisual
                          product={product}
                          finishHex={finish.swatchHex}
                          engraving={build.engraving}
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex justify-between items-baseline gap-2">
                            <h3 className="text-sm font-semibold text-[#141413]">{product.name}</h3>
                            <div className="flex items-baseline gap-1.5 shrink-0">
                              <span className="font-mono text-xs tabular-nums text-[#5C5953] line-through">
                                {formatINR(originalPrice)}
                              </span>
                              <span className="font-mono text-sm tabular-nums font-semibold text-[#1E4D3B]">
                                {formatINR(unitPrice)}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-[#5C5953] mt-1">
                            {finish.name} · {build.deviceOption}
                          </p>
                          {build.engraving && (
                            <p className="text-xs font-mono text-[#1E4D3B] mt-0.5">
                              Stamp: {build.engraving}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAddBuildToBag(build)}
                            className="flex-1 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-xs font-medium hover:bg-[#173D2E] cursor-pointer"
                          >
                            Buy Now
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await api.deleteSavedBuild(build.id);
                              onUserUpdated(res.user);
                            }}
                            aria-label="Remove saved build"
                            className="p-2 rounded-lg border border-[#E5E1D8] text-[#5C5953] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] flex items-start gap-3 text-xs text-[#5C5953]">
                <ShieldCheck className="w-4 h-4 text-[#1E4D3B] shrink-0 mt-0.5" />
                <span>
                  Online digital payments only. Cash on Delivery (COD) is disabled across all customer accounts. Raw card numbers and CVVs are never stored on our servers.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {user.savedPaymentMethods.map((pm) => (
                  <div
                    key={pm.id}
                    className="bg-white border border-[#E5E1D8] rounded-xl p-5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#141413]">{pm.label}</p>
                      <p className="text-xs font-mono text-[#5C5953] mt-0.5">{pm.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await api.deletePaymentMethod(pm.id);
                        onUserUpdated(res.user);
                      }}
                      className="text-xs text-[#5C5953] hover:text-red-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddPaymentMethod}
                className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-4"
              >
                <h3 className="text-sm font-semibold text-[#141413]">
                  Add Digital Payment Label
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={pmType}
                    onChange={(e) => setPmType(e.target.value as 'card' | 'upi' | 'wallet')}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm bg-white"
                  >
                    <option value="upi">UPI ID</option>
                    <option value="wallet">Digital Wallet</option>
                    <option value="card">Masked Card Reference</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Label (e.g. Google Pay)"
                    value={pmLabel}
                    onChange={(e) => setPmLabel(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Detail (e.g. maya@okaxis)"
                    value={pmDetail}
                    onChange={(e) => setPmDetail(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E5E1D8] text-sm font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#1E4D3B] text-[#FAF9F6] text-xs font-medium hover:bg-[#173D2E] cursor-pointer"
                >
                  Save Digital Method
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
