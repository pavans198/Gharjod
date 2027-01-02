import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Search, MapPin, Heart, BedDouble, Bath, Ruler,
  ArrowUpRight, Plus, Menu, X, SlidersHorizontal,
  Home, Phone, MessageCircle, ShieldCheck
} from 'lucide-react';
import './style.css';
import './dashboard.css';
import { AgentExtras, CustomerExtras, AdminExtras } from './DashExtras.jsx';
import './pages.css';
import Profile from './Profile.jsx';
import './session.js';
import './featured.js';
import './reset.js';
import './effects.js';
import AuthModal from './AuthModal.jsx';
import AdminConsole from './AdminConsole.jsx';
import NearMe from './NearMe.jsx';
import { LangToggle, WantsLink, Wants, QrBoard } from './More.jsx';
import './footer.css';
import { uploadPhotos, saveExtras, NewListingFields, EditExtras, EnquiryWhatsApp, BizName, TypeChips, Plans } from './Biz.jsx';
import { TrustRow, CompareBar, LeadStatus, AgentsButton } from './Trust.jsx';
import { PropertyMore, ListingDetails } from './Listing.jsx';
import { Localities, DeepLink, DetailExtras, ReportsButton } from './Extras.jsx';

import { API_URL } from './api.js';
import './ui.css';
import './account.js';
import './upgrade.js';


const money = n =>
  n >= 10000000
    ? `₹${(n / 10000000).toFixed(2)} Cr`
    : n >= 100000
    ? `₹${(n / 100000).toFixed(0)} Lac`
    : `₹${Number(n).toLocaleString('en-IN')}`;

const mapProperty = p => ({
  id: p.id,
  title: p.title,
  type: p.property_type,
  purpose: p.purpose,
  price: Number(p.price),
  priceLabel: money(Number(p.price)),
  location: p.location,
  beds: Number(p.bedrooms || 0),
  baths: Number(p.bathrooms || 0),
  area: Number(p.area_sqft || 0),
  image: p.image_url || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
  tag: new Date(p.featured_until) > new Date() ? 'Featured' : 'Listing',
  description: p.description || 'Property details not provided.',
  agent_name: p.agent_name || '',
  agent_phone: p.agent_phone || '',
  lister_role: p.lister_role || ''
});

const waNumber = phone => {
  const digits = String(phone).replace(/\D/g, '').replace(/^0+/, '');
  return digits.length === 10 ? '91' + digits : digits;
};

function App() {
  const [purpose, setPurpose] = useState('Buy');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('All types');
  const [max, setMax] = useState('');
  const [minBeds, setMinBeds] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [sort, setSort] = useState('new');
  const [near, setNear] = useState(null);
const [saved, setSaved] = useState([]);
const [showSaved, setShowSaved] = useState(false);
const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [menu, setMenu] = useState(false);
  const [authMode, setAuthMode] = useState(null);
  const [listingSubmitting, setListingSubmitting] = useState(false);
  const [listingMessage, setListingMessage] = useState('');
  const [authUser, setAuthUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('gharjod_user') || 'null');
    } catch {
      return null;
    }
  });

  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [agentListings, setAgentListings] = useState([]);
  const [agentEnquiries, setAgentEnquiries] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [editingProperty, setEditingProperty] = useState(null);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [adminPendingListings, setAdminPendingListings] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminActionLoading, setAdminActionLoading] = useState(null);
  const [customerDashboardOpen, setCustomerDashboardOpen] = useState(false);
  const [customerEnquiries, setCustomerEnquiries] = useState([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerError, setCustomerError] = useState('');
  const [enquiryName, setEnquiryName] = useState('');
  const [enquiryPhone, setEnquiryPhone] = useState('');
  const [enquiryEmail, setEnquiryEmail] = useState('');
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [enquirySubmitting, setEnquirySubmitting] = useState(false);
  const [enquiryStatus, setEnquiryStatus] = useState('');

  // Fetch properties from backend
  useEffect(() => {
    fetch(`${API_URL}/properties`)
      .then(res => {
        if (!res.ok) {
          throw new Error('Failed to load properties');
        }
        return res.json();
      })
      .then(data => {
        setProperties(data.map(mapProperty));
        setApiError('');
      })
      .catch(err => {
        console.error(err);
        setApiError('Could not load properties from server.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // Filter properties
 // Filter properties
const filtered = useMemo(() => {
  const list = properties.filter(p =>
    (!showSaved || saved.includes(p.id)) &&
    (purpose === 'All' || p.purpose === purpose) &&
    (type === 'All types' || p.type === type) &&
    (
      !query ||
      p.location.toLowerCase().includes(query.toLowerCase()) ||
      p.title.toLowerCase().includes(query.toLowerCase())
    ) &&
    (!max || p.price <= Number(max)) &&
    (!minPrice || p.price >= Number(minPrice)) &&
    (!minBeds || p.beds >= Number(minBeds)) &&
    (!near || near.some(a => p.location.toLowerCase().includes(a)))
  );
  if (sort === 'low') list.sort((a, b) => a.price - b.price);
  if (sort === 'high') list.sort((a, b) => b.price - a.price);
  list.sort((a, b) => (b.tag === 'Featured') - (a.tag === 'Featured'));
  return list;
}, [properties, purpose, type, query, max, saved, showSaved, minPrice, minBeds, sort, near]);

  const loadCustomerEnquiries = async () => {
    if (!authUser || authUser.role !== 'customer') return;

    setCustomerDashboardOpen(true);
    setCustomerLoading(true);
    setCustomerError('');

    try {
      const token = localStorage.getItem('gharjod_token');
      const response = await fetch(`${API_URL}/enquiries/mine`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not load enquiries');
      }

      setCustomerEnquiries(data);
    } catch (error) {
      setCustomerError(error.message || 'Could not load enquiries');
    } finally {
      setCustomerLoading(false);
    }
  };

  const submitEnquiry = async (event) => {
    event.preventDefault();

    if (!detail?.id) {
      setEnquiryStatus('Property ID is missing.');
      return;
    }

    if (!enquiryPhone.trim()) {
      setEnquiryStatus('Please enter your phone number.');
      return;
    }

    setEnquirySubmitting(true);
    setEnquiryStatus('');

    try {
      const token = localStorage.getItem('gharjod_token');

      const response = await fetch(`${API_URL}/enquiries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          property_id: detail.id,
          name: authUser?.name || enquiryName,
          phone: enquiryPhone,
          email: authUser?.email || enquiryEmail,
          message: enquiryMessage
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Enquiry submission failed');
      }

      setEnquiryStatus('Enquiry submitted successfully!');
      window.dispatchEvent(new CustomEvent('gj-enquiry', { detail: { property: detail, name: authUser?.name || enquiryName, phone: enquiryPhone, email: authUser?.email || enquiryEmail, message: enquiryMessage } }));

      setEnquiryName('');
      setEnquiryPhone('');
      setEnquiryEmail('');
      setEnquiryMessage('');

      if (authUser?.role === 'customer') {
        const tokenForRefresh = localStorage.getItem('gharjod_token');
        const refreshResponse = await fetch(`${API_URL}/enquiries/mine`, {
          headers: { Authorization: `Bearer ${tokenForRefresh}` }
        });

        if (refreshResponse.ok) {
          setCustomerEnquiries(await refreshResponse.json());
        }
      }
    } catch (error) {
      setEnquiryStatus(error.message || 'Could not submit enquiry.');
    } finally {
      setEnquirySubmitting(false);
    }
  };

  const loadAdminPendingListings = async () => {
    if (!authUser || authUser.role !== 'admin') {
      setAdminError('Admin access required.');
      return;
    }

    setAdminPanelOpen(true);
    setAdminLoading(true);
    setAdminError('');

    try {
      const token = localStorage.getItem('gharjod_token');
      const response = await fetch(`${API_URL}/properties/admin/pending`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to load pending listings');
      }

      setAdminPendingListings(data);
    } catch (error) {
      console.error('Admin pending listings error:', error);
      setAdminError(error.message || 'Could not load pending listings');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleAdminStatusChange = async (property, status) => {
    const action = status === 'approved' ? 'approve' : 'reject';

    if (!window.confirm(`Are you sure you want to ${action} "${property.title}"?`)) {
      return;
    }

    setAdminActionLoading(property.id);
    setAdminError('');

    try {
      const token = localStorage.getItem('gharjod_token');
      const response = await fetch(`${API_URL}/properties/${property.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `Failed to ${action} listing`);
      }

      setAdminPendingListings(prev => prev.filter(p => p.id !== property.id));

      if (status === 'approved') {
        const publicResponse = await fetch(`${API_URL}/properties`);

        if (publicResponse.ok) {
          const publicData = await publicResponse.json();
          setProperties(publicData.map(mapProperty));
        }
      }
    } catch (error) {
      console.error('Admin status update error:', error);
      setAdminError(error.message || 'Could not update listing status');
    } finally {
      setAdminActionLoading(null);
    }
  };
  const loadAgentListings = async () => {
    setDashboardOpen(true);
    setDashboardLoading(true);
    setDashboardError('');

    try {
      const token = localStorage.getItem('gharjod_token');

      const response = await fetch(`${API_URL}/properties/mine`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to load your listings');
      }

      const data = await response.json();
      setAgentListings(data);

      const enquiryResponse = await fetch(`${API_URL}/enquiries/agent`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!enquiryResponse.ok) {
        throw new Error('Failed to load enquiries');
      }
      setAgentEnquiries(await enquiryResponse.json());
    } catch (error) {
      console.error('Dashboard error:', error);
      setDashboardError(error.message || 'Could not load listings');
    } finally {
      setDashboardLoading(false);
    }
  };
  const [editingError, setEditingError] = useState('');

  const handleEditSave = async e => {
    e.preventDefault();
    if (!editingProperty) return;

    setEditingError('');

    try {
      const token = localStorage.getItem('gharjod_token');
      const form = e.currentTarget;

      const payload = {
  title: form.elements.namedItem('title').value,
  description: form.elements.namedItem('description').value,
  purpose: form.elements.namedItem('purpose').value,
  property_type: form.elements.namedItem('property_type').value,
  price: Number(form.elements.namedItem('price').value),
  area_sqft: form.elements.namedItem('area_sqft').value || null,
  bedrooms: Number(form.elements.namedItem('bedrooms').value || 0),
  bathrooms: Number(form.elements.namedItem('bathrooms').value || 0),
  location: form.elements.namedItem('location').value,
  image_url: form.elements.namedItem('image_url').value || null
};

      const response = await fetch(
        `${API_URL}/properties/${editingProperty.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update listing');
      }

     setToastMessage('Listing updated successfully! Pending approval.');
      setTimeout(() => setToastMessage(''), 3000);
     setTimeout(() => setToastMessage(''), 3000);

setEditingProperty(null);
await loadAgentListings();
    } catch (error) {
      console.error('Edit listing error:', error);
      setEditingError(error.message || 'Could not update listing');
    }
  };
  const handleDeleteListing = async property => {
    if (!window.confirm(`Are you sure you want to delete "${property.title}"?`)) {
      return;
    }

    try {
      const token = localStorage.getItem('gharjod_token');
      const response = await fetch(`${API_URL}/properties/${property.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete listing');
      }

      await loadAgentListings();
    } catch (error) {
      console.error('Delete listing error:', error);
      window.alert(error.message || 'Could not delete listing');
    }
  };
const uploadPhoto = async e => {
  const input = e.target;
  const file = input.files[0];
  if (!file) return;
  try {
    const response = await fetch(API_URL + '/upload', {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        Authorization: 'Bearer ' + localStorage.getItem('gharjod_token')
      },
      body: file
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Upload failed');
    input.form.elements.namedItem('image_url').value = data.url;
    window.alert('Photo uploaded. Now save the listing.');
  } catch (error) {
    input.value = '';
    window.alert(error.message || 'Upload failed');
  }
};
const getSavedKey = () => `gharjod_saved_${authUser?.id || 'guest'}`;

useEffect(() => {
  try {
    const userSaved = JSON.parse(
      localStorage.getItem(getSavedKey()) || '[]'
    );
    setSaved(Array.isArray(userSaved) ? userSaved : []);
  } catch {
    setSaved([]);
  }
}, [authUser?.id]);

const toggleSave = id => {
  const nextSaved = saved.includes(id)
    ? saved.filter(x => x !== id)
    : [...saved, id];

  setSaved(nextSaved);
  localStorage.setItem(getSavedKey(), JSON.stringify(nextSaved));
};
  const submit = async e => {
    e.preventDefault();
    if (!authUser || !['agent', 'customer'].includes(authUser.role)) {
      setListingMessage('Please login to list your property.');
      return;
    }

    setListingSubmitting(true);
    setListingMessage('');

    try {
      const form = e.currentTarget;
      const data = new FormData(form);

      const payload = {
        title: data.get('title'),
        description: data.get('description'),
        purpose: data.get('purpose'),
        property_type: data.get('property_type'),
        price: Number(data.get('price')),
        area_sqft: data.get('area_sqft') || null,
        bedrooms: Number(data.get('bedrooms') || 0),
        bathrooms: Number(data.get('bathrooms') || 0),
        location: data.get('location'),
        image_url: data.get('image_url') || null
      };
      const photos = await uploadPhotos(data);
      if (!payload.image_url && photos[0]) payload.image_url = photos[0];

      const response = await fetch(`${API_URL}/properties`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('gharjod_token')}`
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Property submission failed');
      }

      await saveExtras(result.id, data, photos);
      setListingMessage(result.message || 'Property submitted successfully!');
      form.reset();

      setTimeout(() => {
        setModal(null);
        setListingMessage('');
      }, 1500);
    } catch (error) {
      setListingMessage(error.message || 'Could not submit property');
    } finally {
      setListingSubmitting(false);
    }
  };

  return (
    <>
      {toastMessage && (<div className="toastNotification"><span className="toastIcon">✓</span>{toastMessage}</div>)}

      <nav className="nav">
        <a className="brand gharjodBrand" href="#top">
  <span className="brandIcon gharjodIcon">
    <Home size={22} />
  </span>

  <span className="gharjodBrandText">
    <span className="gharjodName">
      Ghar<span>Jod</span>
    </span>
    <span className="gharjodTagline">घर, प्लॉट और प्रॉपर्टी – अब एक ही जगह</span>
  </span>
</a>

        <div className="navlinks">
          <a href="#listings">Explore</a>
          <a href="#how">How it works</a>
          <a href="#contact">Contact</a>
        </div>

        <div className="navright">
          {authUser && <Profile onSaved={setAuthUser} />}
<button
  className="savedBtn"
  onClick={() => {
    setShowSaved(prev => !prev);
    setPurpose('All');
  }}
>
  <Heart size={17} />
  {showSaved ? 'Explore' : `Saved (${saved.length})`}
</button>

          {authUser && authUser.role === 'admin' && (
            <button
              className="savedBtn"
              onClick={loadAdminPendingListings}
            >
              Admin Panel
            </button>
          )}

          {authUser?.role === 'admin' && <AdminConsole />}
          {authUser?.role === 'admin' && <ReportsButton />}
          {authUser?.role === 'admin' && <AgentsButton />}
          {authUser && authUser.role === 'agent' && (
            <button
              className="savedBtn"
              onClick={loadAgentListings}
            >
              Agent Dashboard
            </button>
          )}
          {authUser?.role === 'customer' && (
            <button className="savedBtn" onClick={loadAgentListings}>My properties</button>
          )}
          {authUser?.role === 'customer' && (
            <button className="savedBtn" onClick={loadCustomerEnquiries}>
              Customer Dashboard
            </button>
          )}

          {authUser ? (
            <button className="savedBtn logoutBtn" onClick={() => {
              window.gjLogout?.(); localStorage.removeItem('gharjod_token');
              localStorage.removeItem('gharjod_user');
              setAuthUser(null);
            }}>
              <span className="avatar">{authUser.name.charAt(0).toUpperCase()}</span> Logout
            </button>
          ) : (
            <>
              <button className="savedBtn loginBtn" onClick={() => setAuthMode('login')}>
                Login
              </button>
              <button className="savedBtn joinBtn" onClick={() => setAuthMode('register')}>
                Register
              </button>
            </>
          )}

          {['agent', 'customer'].includes(authUser?.role) && (
  <button className="sellBtn" onClick={() => setModal('add')}>
    <Plus size={17}/> List property
  </button>
)}
        </div>

        <button
          className="hamb"
          onClick={() => setMenu(!menu)}
        >
          <Menu/>
        </button>
      </nav>

      {menu && (
        <div className="mobileMenu">
          <a href="#listings" onClick={() => setMenu(false)}>
            Explore
          </a>

          <a href="#how" onClick={() => setMenu(false)}>
            How it works
          </a>

          {['agent', 'customer'].includes(authUser?.role) && (
  <button onClick={() => {
    setMenu(false);
    setModal('add');
  }}>
    List property
  </button>
)}
          {/* mobile-auth */}
          {!authUser && (<>
            <button onClick={() => { setMenu(false); setAuthMode('login'); }}>Login</button>
            <button onClick={() => { setMenu(false); setAuthMode('register'); }}>Register</button>
          </>)}
          {authUser?.role === 'admin' && <AdminConsole />}
          {authUser?.role === 'admin' && <ReportsButton />}
          {authUser?.role === 'admin' && <AgentsButton />}
          {authUser?.role === 'admin' && <button onClick={() => { setMenu(false); loadAdminPendingListings(); }}>Admin Panel</button>}
          {authUser?.role === 'agent' && <button onClick={() => { setMenu(false); loadAgentListings(); }}>Agent Dashboard</button>}
          {authUser?.role === 'customer' && <button onClick={() => { setMenu(false); loadCustomerEnquiries(); }}>Customer Dashboard</button>}
          {authUser?.role === 'customer' && <button onClick={() => { setMenu(false); loadAgentListings(); }}>My properties</button>}
          <button onClick={() => { setMenu(false); setShowSaved(v => !v); setPurpose('All'); }}>{showSaved ? 'Explore' : 'Saved (' + saved.length + ')'}</button>
          {authUser && <button onClick={() => { setMenu(false); window.gjLogout?.(); localStorage.removeItem('gharjod_token'); localStorage.removeItem('gharjod_user'); setAuthUser(null); }}>Logout</button>}
        </div>
      )}

      <main id="top">
        {/* HERO SECTION */}
        <section className="hero">
          <div className="heroText">
            <div className="eyebrow">
              <span className="dot"></span>
              YOUR NEXT CHAPTER STARTS HERE
            </div>

            <h1>
              Find a place<br/>
              to <em>call home.</em>
            </h1>

            <p>
              Discover properties to buy or rent, with local listings
              and direct connections to property owners and agents.
            </p>

            <div className="heroStats">
              <div>
                <b>Local listings</b>
                <small>Explore your neighbourhood</small>
              </div>

              <div>
                <b>Direct enquiries</b>
                <small>Connect with sellers</small>
              </div>
            </div>
          </div>

          <div className="heroVisual">
            <img
              src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=90"
              alt="Modern home"
            />

            <div className="heroBadge">
              <span className="badgeIcon">
                <ShieldCheck size={20}/>
              </span>

              <div>
                <b>Make informed choices</b>
                <small>Always verify property details</small>
              </div>
            </div>
          </div>
        </section>

        {/* SEARCH SECTION */}
        <section className="searchWrap">
          <div className="searchTabs">
            {['Buy', 'Rent', 'All'].map(v => (
              <button
                className={purpose === v ? 'active' : ''}
                onClick={() => setPurpose(v)}
                key={v}
              >
                {v === 'All' ? 'All properties' : v}
              </button>
            ))}
          </div>

          <form
            className="searchBox"
            onSubmit={e => e.preventDefault()}
          >
            <div className="searchField">
              <MapPin/>

              <div>
                <label>LOCATION / KEYWORD</label>

                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Area, city or property"
                />
              </div>
            </div>

            <div className="searchField selectField">
              <SlidersHorizontal/>

              <div>
                <label>PROPERTY TYPE</label>

                <select
                  value={type}
                  onChange={e => setType(e.target.value)}
                >
                  <option>All types</option>
                  <option>Apartment</option>
                  <option>Villa</option>
                  <option>Commercial</option><option>House</option><option>Farm land</option><option>Shop</option><option>Mall shop</option><option>Office</option><option>Godown</option><option>Hotel room</option><option>PG</option>
                  <option>Plot</option>
                </select>
              </div>
            </div>

            <div className="searchField selectField">
              <div>
                <label>MAX PRICE (₹)</label>

                <select
                  value={max}
                  onChange={e => setMax(e.target.value)}
                >
                  <option value="">Any price</option>
                  <option value="3000000">₹30 Lac</option>
                  <option value="6000000">₹60 Lac</option>
                  <option value="10000000">₹1 Cr</option>
                  <option value="20000000">₹2 Cr</option>
                </select>
              </div>
            </div>

            <button className="searchBtn" type="submit">
              <Search size={18}/> Search
            </button>
          </form>
        </section>

        <Localities value={query} onPick={setQuery} />
        <NearMe query={query} near={near} onArea={setQuery} onNear={setNear} />
        <DeepLink properties={properties} onOpen={setDetail} />

        <CompareBar properties={properties} />

        <TypeChips value={type} onPick={setType} />

        <WantsLink />

        {/* LISTINGS */}
        <section className="listings" id="listings">
          <div className="sectionHead">
            <div>
              <div className="eyebrow">CURATED FOR YOU</div>

              <h2>{showSaved ? 'Saved properties' : 'Explore properties'}</h2>
              <p>
                Find your match in the neighbourhoods you love.
              </p>
            </div>

            <div className="resultCount">
              {loading ? 'Loading...' : `${filtered.length} properties`}
            </div>
          </div>

          <div className="filterBar">
            <label>Bedrooms
              <select value={minBeds} onChange={e => setMinBeds(e.target.value)}>
                <option value="">Any</option>
                <option value="1">1+</option>
                <option value="2">2+</option>
                <option value="3">3+</option>
                <option value="4">4+</option>
              </select>
            </label>
            <label>Min price
              <input type="number" min="0" value={minPrice} placeholder="Any" onChange={e => setMinPrice(e.target.value)} />
            </label>
            <label>Sort by
              <select value={sort} onChange={e => setSort(e.target.value)}>
                <option value="new">Newest</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
              </select>
            </label>
            <button type="button" onClick={() => { setQuery(''); setType('All types'); setMax(''); setMinBeds(''); setMinPrice(''); setSort('new'); setNear(null); }}>Reset</button>
          </div>

          {loading && (
            <div className="empty">
              Loading properties...
            </div>
          )}

          {apiError && (
            <div className="empty">
              {apiError}
            </div>
          )}

          {!loading && !apiError && (
            <>
              <div className="cards">
                {filtered.map(p => (
                  <article
                    className="propertyCard"
                    key={p.id}
                  >
                    <div
                      className="cardImage"
                      onClick={() => setDetail(p)}
                    >
                      <img
                        src={p.image}
                        alt={p.title}
                      />

                      <span className="tag">
                        {p.tag}
                      </span>

                      <button
                        className={`heart ${saved.includes(p.id) ? 'hearted' : ''}`}
                        onClick={e => {
                          e.stopPropagation();
                          toggleSave(p.id);
                        }}
                        aria-label="Save property"
                      >
                        <Heart
                          size={18}
                          fill={saved.includes(p.id) ? 'currentColor' : 'none'}
                        />
                      </button>

                      <span className="purposeTag">
                        {p.purpose}
                      </span>
                    </div>

                    <div className="cardBody">
                      <div className="price">
                        {p.priceLabel}
                      </div>

                      <h3>{p.title}</h3>
                      <BizName id={p.id} />

                      <div className="location">
                        <MapPin size={15}/>
                        {p.location}
                      </div>

                      <div className="features">
                        {p.beds > 0 && (
                          <span>
                            <BedDouble size={16}/>
                            {p.beds} Beds
                          </span>
                        )}

                        {p.baths > 0 && (
                          <span>
                            <Bath size={16}/>
                            {p.baths} Baths
                          </span>
                        )}

                        <span>
                          <Ruler size={16}/>
                          {p.area.toLocaleString()} sqft
                        </span>
                      </div>

                      {p.lister_role === 'customer' && <small>Posted by owner</small>}
                      {p.agent_phone && (
                        <div className="quickContact">
                          <a href={'tel:' + p.agent_phone}><Phone size={15}/> Call</a>
                          <a className="wa" target="_blank" rel="noopener noreferrer"
                            href={'https://wa.me/' + waNumber(p.agent_phone) + '?text=' + encodeURIComponent('Hello, I am interested in ' + p.title + ' at ' + p.location + '.')}>
                            <MessageCircle size={15}/> WhatsApp
                          </a>
                        </div>
                      )}

                      <div className="cardBottom">
                        <button
                          className="detailsBtn"
                          onClick={() => setDetail(p)}
                        >
                          View details
                          <ArrowUpRight size={16}/>
                        </button>

                        <button
                          className="contactBtn"
                          onClick={() => setDetail(p)}
                        >
                          <MessageCircle size={16}/>
                          Enquire
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {filtered.length === 0 && (
                <div className="empty">
                  No properties match your filters.
                  Try changing your search.
                </div>
              )}
            </>
          )}
        </section>

        {/* CTA SECTION */}
        <section className="cta" id="how">
          <div>
            <div className="eyebrow">
              ARE YOU A PROPERTY OWNER OR AGENT?
            </div>

            <h2>
              List your property.<br/>
              <em>Find the right buyer.</em>
            </h2>

            <p>
              Share your listing with people looking for their next home.
            </p>

            {['agent', 'customer'].includes(authUser?.role) && (
  <button className="sellBtn light" onClick={() => setModal('add')}>
    <Plus size={18}/> Post a property
  </button>
)}
          </div>

          <div className="ctaSteps">
            <div>
              <b>01</b>
              <span>Add details & photos</span>
            </div>

            <div>
              <b>02</b>
              <span>Publish your listing</span>
            </div>

            <div>
              <b>03</b>
              <span>Connect with enquiries</span>
            </div>
          </div>
        </section>

        <Plans user={authUser} onJoin={() => setAuthMode('register')} />

        <Wants user={authUser} />
        <LangToggle />

        {/* FOOTER */}
        <footer id="contact" className="siteFooter">
          <div className="footGrid">
            <div>
              <a className="brand footBrand" href="#top"><span className="brandIcon"><Home size={20}/></span>Ghar<span>Jod</span></a>
              <p>Buy and rent homes, plots, shops and more in Pune. Talk to the agent directly.</p>
            </div>
            <div><h4>Explore</h4><a href="#listings">Properties</a><a href="#wants">I need a property</a><a href="#plans">Agent plans</a></div>
            <div><h4>Contact</h4><a href="mailto:gharjodd@gmail.com">gharjodd@gmail.com</a><a href="tel:+919699327891">+91 96993 27891</a><a href="https://wa.me/919699327891" target="_blank" rel="noopener noreferrer">WhatsApp us</a><span>Pune, Maharashtra</span></div>
            <div><h4>Legal</h4><a href="/about.html">About and Contact</a><a href="/privacy.html">Privacy Policy</a><a href="/terms.html">Terms of Use</a><a href="/refund.html">Refunds</a></div>
          </div>
          <div className="footBottom"><span>&copy; {new Date().getFullYear()} GharJod. All rights reserved.</span><span>Check ownership and documents before making any payment.</span></div>
        </footer>
      </main>

      {dashboardOpen && (
        <div className="overlay" onClick={() => setDashboardOpen(false)}>
          <div className="agentDashboard" onClick={e => e.stopPropagation()}>
            <div className="dashboardHeader">
              <div>
                <h2>{authUser?.role === 'customer' ? 'My properties' : 'Agent Dashboard'}</h2>
                <p>Manage your property listings</p>
              </div>

              <div className="dashboardActions">
                <button className="savedBtn" onClick={loadAgentListings}>
                  Refresh
                </button>
                <button className="close" onClick={() => setDashboardOpen(false)}>
                  <X />
                </button>
              </div>
            </div>

            <AgentExtras listings={agentListings} enquiries={agentEnquiries}
              onAdd={() => { setDashboardOpen(false); setModal('add'); }} />

            {dashboardLoading ? (
              <p className="dashboardMessage">Loading your listings...</p>
            ) : dashboardError ? (
              <p className="dashboardMessage dashboardError">{dashboardError}</p>
            ) : (
              <>
                <div className="dashboardStats">
                  <div className="dashboardStat">
                    <span>Total Listings</span>
                    <h3>{agentListings.length}</h3>
                  </div>

                  <div className="dashboardStat pendingStat">
                    <span>Pending</span>
                    <h3>{agentListings.filter(p => p.status === 'pending').length}</h3>
                  </div>

                  <div className="dashboardStat approvedStat">
                    <span>Approved</span>
                    <h3>{agentListings.filter(p => p.status === 'approved').length}</h3>
                  </div>

                  <div className="dashboardStat rejectedStat">
                    <span>Rejected</span>
                    <h3>{agentListings.filter(p => p.status === 'rejected').length}</h3>
                  </div>
                </div>

                <div className="dashboardListingSection">
                  <h3>Enquiries ({agentEnquiries.length})</h3>
                  {agentEnquiries.length === 0 ? (
                    <p className="dashboardMessage">No enquiries yet.</p>
                  ) : (
                    <div className="dashboardListingGrid">
                      {agentEnquiries.map(q => (
                        <div className="dashboardProperty" key={q.id}>
                          <h4>{q.property_title}</h4>
                          <p><strong>Name:</strong> {q.name}</p>
                          <p><strong>Phone:</strong> <a href={'tel:' + q.phone}>{q.phone}</a></p>
                          <p><strong>Email:</strong> {q.email || 'Not given'}</p>
                          <p><strong>Message:</strong> {q.message || 'No message'}</p>
                          <p><strong>Date:</strong> {new Date(q.created_at).toLocaleDateString('en-IN')}</p>
                          <LeadStatus id={q.id} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="dashboardListingSection">
                  <h3>My Properties</h3>

                  {agentListings.length === 0 ? (
                    <p className="dashboardMessage">You haven't submitted any properties yet.</p>
                  ) : (
                    <div className="dashboardListingGrid">
                      {agentListings.map(property => (
                        <div className="dashboardProperty" key={property.id}>
                          <div className="dashboardPropertyTop">
                            <h4>{property.title}</h4>
                            <span className={`statusBadge ${property.status}`}>
                              {property.status}
                            </span>
                          </div>

                          <p className="dashboardPropertyLocation">
                            <MapPin size={15} />
                            {property.location}
                          </p>

                          <div className="dashboardPropertyInfo">
                            <span>{property.purpose}</span>
                            <span>{property.property_type}</span>
                          </div>

                          <strong className="dashboardPropertyPrice">
                            ₹{Number(property.price || 0).toLocaleString('en-IN')}
                          </strong>

                          {property.area_sqft && (
                            <p className="dashboardArea">
                              {property.area_sqft} sq.ft.
                            </p>
                          )}

                          <div className="dashboardPropertyActions">
                            <QrBoard property={property} user={authUser} />
                            <EditExtras id={property.id} />
                            <ListingDetails id={property.id} title={property.title} />
                            <button
                              type="button"
                              className="savedBtn"
                              onClick={() => {
                                setEditingError('');
                                setEditingProperty(property);
                              }}
                            >
                              Edit Listing
                            </button>

                            <button
                              type="button"
                              className="deleteListingBtn"
                              onClick={() => handleDeleteListing(property)}
                            >
                              Delete Listing
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {customerDashboardOpen && (
        <div className="overlay" onClick={() => setCustomerDashboardOpen(false)}>
          <div className="agentDashboard" onClick={e => e.stopPropagation()}>
            <div className="dashboardHeader">
              <div>
                <h2>Customer Dashboard</h2>
                <p>Welcome, {authUser?.name}</p>
              </div>
              <div className="dashboardActions">
                <button className="savedBtn" onClick={loadCustomerEnquiries}>
                  Refresh
                </button>
                <button className="close" onClick={() => setCustomerDashboardOpen(false)}>
                  <X />
                </button>
              </div>
            </div>

            <div className="dashboardStats">
              <div className="dashboardStat">
                <span>Saved Properties</span>
                <h3>{saved.length}</h3>
              </div>
              <div className="dashboardStat">
                <span>My Enquiries</span>
                <h3>{customerEnquiries.length}</h3>
              </div>
            </div>

            <CustomerExtras properties={properties} saved={saved}
              onBrowse={() => { setCustomerDashboardOpen(false); setTimeout(() => document.getElementById('listings').scrollIntoView({ behavior: 'smooth' }), 100); }}
              onOpen={p => { setCustomerDashboardOpen(false); setDetail(p); }} />

            <div className="dashboardListingSection">
              <h3>My Profile</h3>
              <div className="dashboardProperty">
                <p><strong>Name:</strong> {authUser?.name || 'N/A'}</p>
                <p><strong>Email:</strong> {authUser?.email || 'N/A'}</p>
                <p><strong>Role:</strong> Customer</p>
              </div>
            </div>

            <div className="dashboardListingSection">
              <h3>Saved Properties</h3>
              {saved.length === 0 ? (
                <p className="dashboardMessage">No saved properties yet.</p>
              ) : (
                <div className="dashboardListingGrid">
                  {properties.filter(property => saved.includes(property.id)).map(property => (
                    <div className="dashboardProperty" key={property.id}>
                      <h4>{property.title}</h4>
                      <p>{property.location}</p>
                      <strong className="dashboardPropertyPrice">
                        {property.priceLabel}
                      </strong>
                      <button
                        className="savedBtn"
                        onClick={() => {
                          setCustomerDashboardOpen(false);
                          setDetail(property);
                        }}
                      >
                        View Property
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="dashboardListingSection">
              <h3>My Enquiries</h3>
              {customerLoading ? (
                <p className="dashboardMessage">Loading enquiries...</p>
              ) : customerError ? (
                <p className="dashboardMessage dashboardError">{customerError}</p>
              ) : customerEnquiries.length === 0 ? (
                <p className="dashboardMessage">You have not submitted any enquiries yet.</p>
              ) : (
                <div className="dashboardListingGrid">
                  {customerEnquiries.map(enquiry => (
                    <div className="dashboardProperty" key={enquiry.id}>
                      <h4>{enquiry.property_title}</h4>
                      <p>{enquiry.property_location}</p>
                      <p><strong>Phone:</strong> {enquiry.phone}</p>
                      <p><strong>Message:</strong> {enquiry.message || 'No message'}</p>
                      <p>
                        <strong>Date:</strong>{' '}
                        {new Date(enquiry.created_at).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {adminPanelOpen && (
        <div className="overlay" onClick={() => setAdminPanelOpen(false)}>
          <div className="agentDashboard" onClick={e => e.stopPropagation()}>
            <div className="dashboardHeader">
              <div>
                <h2>Admin Panel</h2>
                <p>Review and manage pending property listings</p>
                <p><strong>{adminPendingListings.length}</strong> pending listings</p>
              </div>

              <div className="dashboardActions">
                <button
                  type="button"
                  className="savedBtn"
                  onClick={loadAdminPendingListings}
                  disabled={adminLoading}
                >
                  Refresh
                </button>
                <button
                  type="button"
                  className="close"
                  onClick={() => setAdminPanelOpen(false)}
                >
                  <X />
                </button>
              </div>
            </div>

            <AdminExtras refreshKey={adminPendingListings} />

            {adminError && (
              <p className="dashboardMessage dashboardError">
                {adminError}
              </p>
            )}

            {adminLoading ? (
              <p className="dashboardMessage">Loading pending listings...</p>
            ) : adminPendingListings.length === 0 ? (
              <p className="dashboardMessage">No pending listings found.</p>
            ) : (
              <div className="dashboardListingGrid">
                {adminPendingListings.map(property => (
                  <div className="dashboardProperty" key={property.id}>
                    <div className="dashboardPropertyTop">
                      <h4>{property.title}</h4>
                      <span className="statusBadge pending">Pending</span>
                    </div>

                    <p className="dashboardPropertyLocation">
                      <MapPin size={15} />
                      {property.location || 'Location not provided'}
                    </p>

                    <div className="dashboardPropertyInfo">
                      <span>{property.purpose || 'N/A'}</span>
                      <span>{property.property_type || 'N/A'}</span>
                    </div>

                    <strong className="dashboardPropertyPrice">
                      ₹{Number(property.price || 0).toLocaleString('en-IN')}
                    </strong>

                    {property.area_sqft && (
                      <p className="dashboardArea">
                        {property.area_sqft} sq.ft.
                      </p>
                    )}

                    <div className="adminAgentInfo">
                      <p><strong>{property.lister_role === 'customer' ? 'Owner' : 'Agent'}:</strong> {property.agent_name || 'Unknown'}</p>
                      <p><strong>Email:</strong> {property.email || 'Not available'}</p>
                    </div>

                    <div className="dashboardPropertyActions">
                      <button
                        type="button"
                        className="sellBtn"
                        disabled={adminActionLoading === property.id}
                        onClick={() => handleAdminStatusChange(property, 'approved')}
                      >
                        {adminActionLoading === property.id ? 'Processing...' : 'Approve'}
                      </button>

                      <button
                        type="button"
                        className="deleteListingBtn"
                        disabled={adminActionLoading === property.id}
                        onClick={() => handleAdminStatusChange(property, 'rejected')}
                      >
                        {adminActionLoading === property.id ? 'Processing...' : 'Reject'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {editingProperty && (
        <div className="overlay" onClick={() => setEditingProperty(null)}>
          <div className="formModal" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              className="close"
              onClick={() => setEditingProperty(null)}
            >
              <X />
            </button>

            <h2>Edit Listing</h2>
            <p className="formIntro">
              Update your property details. Updated listings will be submitted for approval.
            </p>

            {editingError && (
              <p className="dashboardMessage dashboardError">
                {editingError}
              </p>
            )}

            <form className="listingForm" onSubmit={handleEditSave}>
              <label>
                Property Title
                <input
                  name="title"
                  defaultValue={editingProperty.title || ''}
                  required
                />
              </label>

              <div className="formRow">
                <label>
                  Purpose
                  <select name="purpose" defaultValue={editingProperty.purpose || 'Buy'}>
                    <option value="Buy">Buy</option>
                    <option value="Rent">Rent</option>
                  </select>
                </label>

                <label>
                  Property Type
                  <select
                    name="property_type"
                    defaultValue={editingProperty.property_type || 'Apartment'}
                  >
                    <option value="Apartment">Apartment</option>
                    <option value="House">House</option>
                    <option value="Villa">Villa</option>
                    <option value="Plot">Plot</option>
                    <option value="Commercial">Commercial</option><option value="House">House</option><option value="Farm land">Farm land</option><option value="Shop">Shop</option><option value="Mall shop">Mall shop</option><option value="Office">Office</option><option value="Godown">Godown</option><option value="Hotel room">Hotel room</option><option value="PG">PG</option>
                  </select>
                </label>
              </div>

              <div className="formRow">
                <label>
                  Price (₹)
                  <input
                    name="price"
                    type="number"
                    min="1"
                    defaultValue={editingProperty.price || ''}
                    required
                  />
                </label>

                <label>
                  Area (sq.ft.)
                  <input
                    name="area_sqft"
                    type="number"
                    min="0"
                    defaultValue={editingProperty.area_sqft || ''}
                  />
                </label>
              </div>

              <div className="formRow">
                <label>
                  Bedrooms
                  <input
                    name="bedrooms"
                    type="number"
                    min="0"
                    defaultValue={editingProperty.bedrooms || 0}
                  />
                </label>

                <label>
                  Bathrooms
                  <input
                    name="bathrooms"
                    type="number"
                    min="0"
                    defaultValue={editingProperty.bathrooms || 0}
                  />
                </label>
              </div>

              <label>
                Location
                <input
                  name="location"
                  defaultValue={editingProperty.location || ''}
                  required
                />
              </label>

              <label>
                Upload photo (JPG, PNG, WEBP, max 3 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPhoto} />
              </label>

              <label>
                Image URL
                <input
                  name="image_url"
                  type="url"
                  defaultValue={editingProperty.image_url || ''}
                />
              </label>

              <label>
                Description
                <textarea
                  name="description"
                  rows="4"
                  defaultValue={editingProperty.description || ''}
                />
              </label>

              <button type="submit" className="sellBtn submitBtn">
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
      {authMode && (
        <AuthModal
          mode={authMode}
          onClose={() => setAuthMode(null)}
          onSuccess={user => {
            setAuthUser(user);
            setAuthMode(null);
          }}
        />
      )}

      {/* PROPERTY DETAIL MODAL */}
      {detail && (
        <div
          className="overlay"
          onClick={() => setDetail(null)}
        >
          <div
            className="detailModal"
            onClick={e => e.stopPropagation()}
          >
            <button
              className="close"
              onClick={() => setDetail(null)}
            >
              <X/>
            </button>

            <img
              className="detailImg"
              title="Click to see the full photo"
              onClick={e => e.currentTarget.classList.toggle('full')}
              src={detail.image}
              alt={detail.title}
            />

            <div className="detailContent">
              <span className="tag inlineTag">
                {detail.purpose}
              </span>

              <div className="price detailPrice">
                {detail.priceLabel}
              </div>

              <h2>{detail.title}</h2>
              <BizName id={detail.id} />

              <div className="location">
                <MapPin size={16}/>
                {detail.location}
              </div>

              <div className="features detailFeatures">
                {detail.beds > 0 && (
                  <span>
                    <BedDouble/>
                    {detail.beds} Beds
                  </span>
                )}

                {detail.baths > 0 && (
                  <span>
                    <Bath/>
                    {detail.baths} Baths
                  </span>
                )}

                <span>
                  <Ruler/>
                  {detail.area.toLocaleString()} sqft
                </span>
              </div>

              <p>{detail.description}</p>

              <PropertyMore property={detail} />

              <div className="detailActions">
                <button
                  className="contactBtn"
                  onClick={() => {
                    if (detail.agent_phone) {
                      window.location.href = `tel:${detail.agent_phone}`;
                    } else {
                      alert('Agent phone number is not available.');
                    }
                  }}
                >
                  <Phone size={17}/> Call
                </button>

                <button
                  className="sellBtn"
                  onClick={() => {
                    if (detail.agent_phone) {
                      const message = encodeURIComponent(
                        `Hello, I am interested in ${detail.title} at ${detail.location}.`
                      );

                      window.open(
                        `https://wa.me/${waNumber(detail.agent_phone)}?text=${message}`,
                        '_blank'
                      );
                    } else {
                      alert('Agent phone number is not available.');
                    }
                  }}
                >
                  <MessageCircle size={17}/>
                  WhatsApp enquiry
                </button>
              </div>

              <DetailExtras property={detail} />

              <TrustRow property={detail} />

              <div className="enquiryForm">
                <EnquiryWhatsApp property={detail} />
                <h3>Send Property Enquiry</h3>

                {(!authUser || authUser.role === 'customer') ? (
                  <form onSubmit={submitEnquiry}>
                    {!authUser && (
                      <>
                        <input
                          className="enquiryInput"
                          type="text"
                          placeholder="Your full name"
                          value={enquiryName}
                          onChange={e => setEnquiryName(e.target.value)}
                          required
                        />
                        <input
                          className="enquiryInput"
                          type="email"
                          placeholder="Your email" required
                          value={enquiryEmail}
                          onChange={e => setEnquiryEmail(e.target.value)}
                        />
                      </>
                    )}

                    <input
                      className="enquiryInput"
                      type="tel"
                      placeholder="Your phone number"
                      value={enquiryPhone}
                      onChange={e => setEnquiryPhone(e.target.value)}
                      required
                    />

                    <textarea
                      className="enquiryInput"
                      placeholder="Write your message (optional)"
                      value={enquiryMessage}
                      onChange={e => setEnquiryMessage(e.target.value)}
                      rows={3}
                    />

                    <button
                      className="contactBtn"
                      type="submit"
                      disabled={enquirySubmitting}
                    >
                      {enquirySubmitting ? 'Submitting...' : 'Send Enquiry'}
                    </button>

                    {enquiryStatus && (
                      <p role="status">{enquiryStatus}</p>
                    )}
                  </form>
                ) : (
                  <p>Only customer accounts can submit enquiries while logged in.</p>
                )}
              </div>

              {properties.some(x => x.id !== detail.id && x.type === detail.type) && (
                <div className="similar">
                  <h3>Similar properties</h3>
                  <div className="similarGrid">
                    {properties.filter(x => x.id !== detail.id && x.type === detail.type).slice(0, 3).map(x => (
                      <button type="button" key={x.id} onClick={e => {
                        e.currentTarget.closest('.detailModal').scrollTo({ top: 0, behavior: 'smooth' });
                        setEnquiryStatus('');
                        setDetail(x);
                      }}>
                        <img src={x.image} alt="" />
                        <b>{x.priceLabel}</b>
                        <span>{x.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <small className="disclaimer">
                Independently verify listing details and owner credentials.
              </small>
            </div>
          </div>
        </div>
      )}

      {/* ADD PROPERTY MODAL */}
      {modal === 'add' && (
        <div
          className="overlay"
          onClick={() => setModal(null)}
        >
          <div
            className="formModal"
            onClick={e => e.stopPropagation()}
          >
            <button
              className="close"
              onClick={() => setModal(null)}
            >
              <X/>
            </button>

            <div className="eyebrow">
              NEW LISTING
            </div>

            <h2>List your property</h2>

            <p className="formIntro">
              Login and backend submission will be required
              to publish a real listing.
            </p>

            <form
              onSubmit={submit}
              className="listingForm"
            >
              <label>
                Property title
                <input
                  name="title"
                  required
                  placeholder="e.g. 2 BHK apartment in Baner"
                />
              </label>

              <div className="formRow">
                <label>
                  Listing type
                  <select name="purpose" required>
                    <option value="Buy">Buy</option>
                    <option value="Rent">Rent</option>
                  </select>
                </label>

                <label>
                  Property type
                  <select name="property_type" required>
                    <option value="Apartment">Apartment</option>
                    <option value="Villa">Villa</option>
                    <option value="Commercial">Commercial</option><option value="House">House</option><option value="Farm land">Farm land</option><option value="Shop">Shop</option><option value="Mall shop">Mall shop</option><option value="Office">Office</option><option value="Godown">Godown</option><option value="Hotel room">Hotel room</option><option value="PG">PG</option>
                    <option value="Plot">Plot</option>
                  </select>
                </label>
              </div>

              <div className="formRow">
                <label>
                  Price (₹)
                  <input
                    name="price"
                    required
                    type="number"
                    min="1"
                    placeholder="Price"
                  />
                </label>

                <label>
                  Area (sqft)
                  <input
                    name="area_sqft"
                    type="number"
                    min="1"
                    placeholder="Area"
                  />
                </label>
              </div>

              <div className="formRow">
                <label>
                  Bedrooms
                  <input name="bedrooms" type="number" min="0" step="1" placeholder="e.g. 2" />
                </label>
                <label>
                  Bathrooms
                  <input name="bathrooms" type="number" min="0" step="1" placeholder="e.g. 2" />
                </label>
              </div>

              <label>
                Location
                <input
                  name="location"
                  required
                  placeholder="Area, city"
                />
              </label>

              <label>
                Upload photo (JPG, PNG, WEBP, max 3 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPhoto} />
              </label>

              <label>
                Photo URL
                <input
                  name="image_url"
                  type="url"
                  placeholder="Image URL (optional)"
                />
              </label>

              <label>
                Description
                <textarea
                  name="description"
                  rows="3"
                  placeholder="Describe the property"
                />
              </label>

              <NewListingFields />

              {listingMessage && (
                <div className="authError">
                  {listingMessage}
                </div>
              )}

              <button
                className="sellBtn submitBtn"
                type="submit"
                disabled={listingSubmitting}
              >
                {listingSubmitting ? 'Submitting...' : 'Submit listing'}
                {!listingSubmitting && <ArrowUpRight size={17}/>}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App/>);
























