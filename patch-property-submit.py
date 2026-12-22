from pathlib import Path
import re

p = Path("src/main.jsx")
s = p.read_text(encoding="utf-8")
backup = Path("src/main-property-submit-backup.jsx")
backup.write_text(s, encoding="utf-8")

# Add submission state
needle = "  const [authMode, setAuthMode] = useState(null);"
if needle not in s:
    raise SystemExit("Could not find authMode state. File unchanged.")

if "listingSubmitting" not in s:
    s = s.replace(
        needle,
        needle + "\n  const [listingSubmitting, setListingSubmitting] = useState(false);\n  const [listingMessage, setListingMessage] = useState('');",
        1
    )

# Replace the old submit function
old_submit = """  const submit = e => {
    e.preventDefault();
    setModal('add');
  };"""

new_submit = """  const submit = async e => {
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
  };"""

if old_submit not in s:
    raise SystemExit("Old submit function not found. File unchanged.")

s = s.replace(old_submit, new_submit, 1)

# Replace the form section only
pattern = r'<form\s+onSubmit=\{submit\}\s+className="listingForm"\s*>.*?</form>'
replacement = """<form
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
            </form>"""

s2, count = re.subn(pattern, replacement, s, count=1, flags=re.DOTALL)
if count != 1:
    raise SystemExit("Form replacement failed. Original main.jsx unchanged.")

s = s2
p.write_text(s, encoding="utf-8")

print("PATCH SUCCESS: Property form connected to POST /api/properties")
print("Backup created: src/main-property-submit-backup.jsx")
