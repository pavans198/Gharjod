import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Search, MapPin, Heart, BedDouble, Bath, Ruler,
  ArrowUpRight, Plus, Menu, X, SlidersHorizontal,
  Home, Phone, MessageCircle, ShieldCheck
} from 'lucide-react';
import './style.css';
import AuthModal from './AuthModal.jsx';

const API_URL = 'http://localhost:5000/api';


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
  tag: 'Listing',
  description: p.description || 'Property details not provided.',
  agent_name: p.agent_name || '',
  agent_phone: p.agent_phone || ''
});

function App() {
  const [purpose, setPurpose] = useState('Buy');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('All types');
  const [max, setMax] = useState('');
  const [saved, setSaved] = useState([]);
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [menu, setMenu] = useState(false);
  const [authMode, setAuthMode] = useState(null);
  const [listingSubmitting, setListingSubmitting] = useState(false);
  const [listingMessage, setListingMessage] = useState('');
  const [authUser, setAuthUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('estatehub_user') || 'null');
    } catch {
      return null;
    }
  });

  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [agentListings, setAgentListings] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [editingProperty, setEditingProperty] = useState(null);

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
  const filtered = useMemo(() => {
    return properties.filter(p =>
      (purpose === 'All' || p.purpose === purpose) &&
      (type === 'All types' || p.type === type) &&
      (
        !query ||
        p.location.toLowerCase().includes(query.toLowerCase()) ||
        p.title.toLowerCase().includes(query.toLowerCase())
      ) &&
      (!max || p.price <= Number(max))
    );
  }, [properties, purpose, type, query, max]);

  const loadAgentListings = async () => {
    setDashboardOpen(true);
    setDashboardLoading(true);
    setDashboardError('');

    try {
      const token = localStorage.getItem('estatehub_token');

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
      const token = localStorage.getItem('estatehub_token');
      const form = e.currentTarget;

      const payload = {
        title: form.title.value,
        description: form.description.value,
        purpose: form.purpose.value,
        property_type: form.property_type.value,
        price: Number(form.price.value),
        area_sqft: form.area_sqft.value || null,
        bedrooms: Number(form.bedrooms.value || 0),
        bathrooms: Number(form.bathrooms.value || 0),
        location: form.location.value,
        image_url: form.image_url.value || null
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
      const token = localStorage.getItem('estatehub_token');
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
  const toggleSave = id => {
    setSaved(s =>
      s.includes(id)
        ? s.filter(x => x !== id)
        : [...s, id]
    );
  };

  const submit = async e => {
    e.preventDefault();
    if (!authUser) {
      setAuthMode('login');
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
        location: data.get('location'),
        image_url: data.get('image_url') || null
      };

      const response = await fetch(`${API_URL}/properties`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('estatehub_token')}`
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Property submission failed');
      }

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
      <nav className="nav">
        <a className="brand" href="#top">
          <span className="brandIcon">
            <Home size={21}/>
          </span>
          Estate<span>Hub</span>
        </a>

        <div className="navlinks">
          <a href="#listings">Explore</a>
          <a href="#how">How it works</a>
          <a href="#contact">Contact</a>
        </div>

        <div className="navright">
          <button
            className="savedBtn"
            onClick={() => setPurpose('All')}
          >
            <Heart size={17}/> Saved ({saved.length})
          </button>

          {authUser && authUser.role === 'agent' && (
            <button
              className="savedBtn"
              onClick={loadAgentListings}
            >
              Agent Dashboard
            </button>
          )}
          {authUser ? (
            <button className="savedBtn" onClick={() => {
              localStorage.removeItem('estatehub_token');
              localStorage.removeItem('estatehub_user');
              setAuthUser(null);
            }}>
              Logout ({authUser.name})
            </button>
          ) : (
            <>
              <button className="savedBtn" onClick={() => setAuthMode('login')}>
                Login
              </button>
              <button className="savedBtn" onClick={() => setAuthMode('register')}>
                Register
              </button>
            </>
          )}

          <button
            className="sellBtn"
            onClick={() => authUser ? setModal('add') : setAuthMode('login')}
          >
            <Plus size={17}/> List property
          </button>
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

          <button onClick={() => {
            setMenu(false);
            authUser ? setModal('add') : setAuthMode('login');
          }}>
            List property
          </button>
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
                  <option>Commercial</option>
                  <option>Plot</option>
                </select>
              </div>
            </div>

            <div className="searchField selectField">
              <div>
                <label>MAX PRICE (â‚¹)</label>

                <select
                  value={max}
                  onChange={e => setMax(e.target.value)}
                >
                  <option value="">Any price</option>
                  <option value="3000000">â‚¹30 Lac</option>
                  <option value="6000000">â‚¹60 Lac</option>
                  <option value="10000000">â‚¹1 Cr</option>
                  <option value="20000000">â‚¹2 Cr</option>
                </select>
              </div>
            </div>

            <button className="searchBtn" type="submit">
              <Search size={18}/> Search
            </button>
          </form>
        </section>

        {/* LISTINGS */}
        <section className="listings" id="listings">
          <div className="sectionHead">
            <div>
              <div className="eyebrow">CURATED FOR YOU</div>

              <h2>Explore properties</h2>

              <p>
                Find your match in the neighbourhoods you love.
              </p>
            </div>

            <div className="resultCount">
              {loading ? 'Loading...' : `${filtered.length} properties`}
            </div>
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

            <button
              className="sellBtn light"
              onClick={() => authUser ? setModal('add') : setAuthMode('login')}
            >
              <Plus size={18}/> Post a property
            </button>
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

        {/* FOOTER */}
        <footer id="contact">
          <a className="brand footBrand" href="#top">
            <span className="brandIcon">
              <Home size={20}/>
            </span>
            Estate<span>Hub</span>
          </a>

          <p>Find a place to call home.</p>

          <div className="footNote">
            Â© 2026 GharJod Â· Demo listing platform.
            Listings are illustrative. Independently verify property
            ownership, pricing, title, approvals and agent credentials.
          </div>
        </footer>
      </main>

      {dashboardOpen && (
        <div className="overlay" onClick={() => setDashboardOpen(false)}>
          <div className="agentDashboard" onClick={e => e.stopPropagation()}>
            <div className="dashboardHeader">
              <div>
                <h2>Agent Dashboard</h2>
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
                    <option value="Commercial">Commercial</option>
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
                        `https://wa.me/${detail.agent_phone.replace(/\D/g, '')}?text=${message}`,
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
                    <option value="Commercial">Commercial</option>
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

              <label>
                Location
                <input
                  name="location"
                  required
                  placeholder="Area, city"
                />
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












