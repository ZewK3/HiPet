# Migration Guide - Schema v3.0 to v3.1 (UUID + Translation System)

## 📋 Thay đổi chính

### 1. **Lookup Tables: INTEGER ID → UUID**
- `species.id` → `species.uuid`
- `breeds.id` → `breeds.uuid` 
- `provinces.id` → `provinces.uuid`

### 2. **Foreign Keys Updated**
- `pets.breed_id` → `pets.breed_uuid`
- `pets.province_id` → `pets.province_uuid`
- `breeds.species_id` → `breeds.species_uuid`

### 3. **Removed Columns**
- ❌ `species.name_en`, `species.icon`, `species.description`
- ❌ `breeds.name_en`, `breeds.description`
- ❌ `provinces.code`

### 4. **New Columns**
- ✅ `species.slug` (for translation keys)
- ✅ `breeds.slug` (for translation keys)
- ✅ `provinces.slug` (for translation keys)
- ✅ `provinces.region` (kept, but values changed: "Bắc"/"Trung"/"Nam" → "north"/"central"/"south")

### 5. **New Table**
- ✅ `translations` - Centralized translation management

---

## 🔄 Migration Steps

### Step 1: Backup Current Data
```bash
# Backup D1 database (via Cloudflare dashboard)
# Export as SQL dump or use wrangler
wrangler d1 export hipet-db --output backup.sql
```

### Step 2: Run New Schema
```bash
# Apply new schema
wrangler d1 execute hipet-db --file=schema-v3-optimized.sql
```

### Step 3: Seed Master Data
```bash
# Insert species, breeds, provinces, translations
wrangler d1 execute hipet-db --file=seed-data.sql
```

### Step 4: Migrate Existing Pets Data

#### Option A: If you have existing pets (with breed_id as INTEGER)
```sql
-- Create temporary mapping table
CREATE TEMP TABLE breed_uuid_mapping AS
SELECT 
    ROW_NUMBER() OVER (ORDER BY b.name) as old_id,
    b.uuid as new_uuid,
    b.name
FROM breeds b
ORDER BY b.name;

-- Update pets table
UPDATE pets
SET breed_uuid = (
    SELECT new_uuid FROM breed_uuid_mapping 
    WHERE old_id = pets.breed_id
);

-- Same for provinces
CREATE TEMP TABLE province_uuid_mapping AS
SELECT 
    ROW_NUMBER() OVER (ORDER BY p.name) as old_id,
    p.uuid as new_uuid,
    p.name
FROM provinces p
ORDER BY p.name;

UPDATE pets
SET province_uuid = (
    SELECT new_uuid FROM province_uuid_mapping 
    WHERE old_id = pets.province_id
);
```

#### Option B: If starting fresh (recommended)
```sql
-- Clear old data
DELETE FROM pets;
DELETE FROM species;
DELETE FROM breeds;
DELETE FROM provinces;

-- Run seed-data.sql to populate with UUIDs
```

### Step 5: Update Backend API

#### File: `backend/modules/routes/pets-mutations.js`

**Before:**
```javascript
const { breed_id, province_id } = data;

INSERT INTO pets (user_uuid, breed_id, province_id, ...)
VALUES (?, ?, ?, ...)
```

**After:**
```javascript
const { breed_uuid, province_uuid } = data;

INSERT INTO pets (user_uuid, breed_uuid, province_uuid, ...)
VALUES (?, ?, ?, ...)
```

#### File: `backend/modules/routes/pets-get.js`

**Before:**
```javascript
SELECT p.*, b.name as breed_name, s.name as species_name
FROM pets p
JOIN breeds b ON p.breed_id = b.id
JOIN species s ON b.species_id = s.id
```

**After:**
```javascript
SELECT p.*, b.name as breed_name, s.name as species_name
FROM pets p
JOIN breeds b ON p.breed_uuid = b.uuid
JOIN species s ON b.species_uuid = s.uuid
```

### Step 6: Update Frontend

#### File: `frontend/js/pets/pets-form.js`

**Before:**
```javascript
const petData = {
    species: formData.get('species'),  // User typed text
    breed: formData.get('breed'),      // User typed text
    // ...
};
```

**After:**
```javascript
const petData = {
    breed_uuid: formData.get('breed_uuid'),     // UUID from dropdown
    province_uuid: formData.get('province_uuid'), // UUID from dropdown
    // ...
};
```

#### File: `frontend/index.html`

**Before:**
```html
<input type="text" name="species" placeholder="Chó, Mèo, ...">
<input type="text" name="breed" placeholder="Golden Retriever, ...">
<input type="text" name="location" placeholder="Hà Nội, TP HCM, ...">
```

**After:**
```html
<!-- Load species dropdown from API -->
<select name="species" id="pet-species" required>
    <option value="">-- Chọn chủng loại --</option>
</select>

<!-- Load breeds dynamically based on species -->
<select name="breed_uuid" id="pet-breed" required>
    <option value="">-- Chọn giống loài --</option>
</select>

<!-- Load provinces dropdown -->
<select name="province_uuid" id="pet-province">
    <option value="">-- Chọn tỉnh/thành --</option>
</select>
```

### Step 7: Create Dropdown Population Logic

#### File: `frontend/js/pets/pets-dropdowns.js` (NEW)
```javascript
import { API_URL } from '../core/config.js';
import { t } from '../core/translation.js';

let speciesCache = [];
let breedsCache = [];
let provincesCache = [];

// Load all master data on page load
export async function loadMasterData() {
    try {
        // Load species
        const speciesRes = await fetch(`${API_URL}/species`);
        const speciesData = await speciesRes.json();
        speciesCache = speciesData.data;
        
        // Load all breeds (will filter by species later)
        const breedsRes = await fetch(`${API_URL}/breeds`);
        const breedsData = await breedsRes.json();
        breedsCache = breedsData.data;
        
        // Load provinces
        const provincesRes = await fetch(`${API_URL}/provinces`);
        const provincesData = await provincesRes.json();
        provincesCache = provincesData.data;
        
        return true;
    } catch (error) {
        console.error('Failed to load master data:', error);
        return false;
    }
}

// Populate species dropdown
export function populateSpeciesDropdown(selectElement) {
    selectElement.innerHTML = `<option value="">${t('ui.select.species')}</option>`;
    
    speciesCache.forEach(species => {
        const option = document.createElement('option');
        option.value = species.uuid;
        option.textContent = species.name; // Database already has Vietnamese name
        option.dataset.slug = species.slug;
        selectElement.appendChild(option);
    });
}

// Populate breeds dropdown based on selected species
export function populateBreedsDropdown(selectElement, speciesUuid) {
    selectElement.innerHTML = `<option value="">${t('ui.select.breed')}</option>`;
    
    if (!speciesUuid) return;
    
    const filteredBreeds = breedsCache.filter(b => b.species_uuid === speciesUuid);
    
    filteredBreeds.forEach(breed => {
        const option = document.createElement('option');
        option.value = breed.uuid;
        option.textContent = breed.name;
        option.dataset.slug = breed.slug;
        selectElement.appendChild(option);
    });
}

// Populate provinces dropdown
export function populateProvincesDropdown(selectElement) {
    selectElement.innerHTML = `<option value="">${t('ui.select.province')}</option>`;
    
    // Group by region
    const regions = {
        north: [],
        central: [],
        south: []
    };
    
    provincesCache.forEach(p => {
        if (regions[p.region]) {
            regions[p.region].push(p);
        }
    });
    
    // Add with optgroups
    Object.entries(regions).forEach(([region, provinces]) => {
        if (provinces.length === 0) return;
        
        const optgroup = document.createElement('optgroup');
        optgroup.label = t(`ui.region.${region}`); // "Miền Bắc", "Miền Trung", "Miền Nam"
        
        provinces.forEach(province => {
            const option = document.createElement('option');
            option.value = province.uuid;
            option.textContent = province.name;
            option.dataset.region = province.region;
            optgroup.appendChild(option);
        });
        
        selectElement.appendChild(optgroup);
    });
}

// Setup cascading dropdowns for pet form
export function setupPetFormDropdowns() {
    const speciesSelect = document.getElementById('pet-species');
    const breedSelect = document.getElementById('pet-breed');
    const provinceSelect = document.getElementById('pet-province');
    
    // Populate species and provinces on load
    populateSpeciesDropdown(speciesSelect);
    populateProvincesDropdown(provinceSelect);
    
    // When species changes, update breeds
    speciesSelect.addEventListener('change', (e) => {
        const speciesUuid = e.target.value;
        populateBreedsDropdown(breedSelect, speciesUuid);
    });
}
```

### Step 8: Update Backend API Routes

#### New GET endpoints needed:

**File: `backend/modules/routes/system.js`** (or create new `master-data.js`)

```javascript
// GET /api/species
export async function getSpecies(request, env) {
    const result = await env.DB.prepare(`
        SELECT uuid, name, slug, display_order
        FROM species
        WHERE is_active = 1
        ORDER BY display_order
    `).all();
    
    return successResponse('Species loaded', result.results);
}

// GET /api/breeds?species_uuid=xxx
export async function getBreeds(request, env) {
    const url = new URL(request.url);
    const speciesUuid = url.searchParams.get('species_uuid');
    
    let query = `
        SELECT uuid, species_uuid, name, slug, display_order
        FROM breeds
        WHERE is_active = 1
    `;
    
    const params = [];
    if (speciesUuid) {
        query += ` AND species_uuid = ?`;
        params.push(speciesUuid);
    }
    
    query += ` ORDER BY display_order`;
    
    const result = await env.DB.prepare(query).bind(...params).all();
    return successResponse('Breeds loaded', result.results);
}

// GET /api/provinces?region=north
export async function getProvinces(request, env) {
    const url = new URL(request.url);
    const region = url.searchParams.get('region');
    
    let query = `
        SELECT uuid, name, slug, region, display_order
        FROM provinces
        WHERE is_active = 1
    `;
    
    const params = [];
    if (region) {
        query += ` AND region = ?`;
        params.push(region);
    }
    
    query += ` ORDER BY display_order`;
    
    const result = await env.DB.prepare(query).bind(...params).all();
    return successResponse('Provinces loaded', result.results);
}
```

### Step 9: Update Worker Routes

**File: `backend/worker.js`**

Add new routes:
```javascript
// Master data routes
if (pathname === '/api/species' && method === 'GET') {
    return getSpecies(request, env);
}
if (pathname === '/api/breeds' && method === 'GET') {
    return getBreeds(request, env);
}
if (pathname === '/api/provinces' && method === 'GET') {
    return getProvinces(request, env);
}

// Translation routes
if (pathname.startsWith('/api/translations/') && method === 'GET') {
    if (pathname.includes('/category/')) {
        return getTranslationsByCategory(request, env);
    }
    return getTranslations(request, env);
}
```

### Step 10: Test Migration

```javascript
// Test API endpoints
fetch('/api/species').then(r => r.json()).then(console.log);
fetch('/api/breeds?species_uuid=550e8400-e29b-41d4-a716-446655440001').then(r => r.json()).then(console.log);
fetch('/api/provinces?region=north').then(r => r.json()).then(console.log);
fetch('/api/translations/vi').then(r => r.json()).then(console.log);

// Test pet creation with UUIDs
const testPet = {
    breed_uuid: 'breed-dog-009', // Golden Retriever
    province_uuid: 'province-001', // Hà Nội
    gender: 'male',
    age_months: 6,
    vaccinated: 1,
    price: 5000000,
    quantity: 1,
    description: 'Test pet'
};

fetch('/api/pets', {
    method: 'POST',
    headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    },
    body: JSON.stringify(testPet)
}).then(r => r.json()).then(console.log);
```

---

## ✅ Verification Checklist

- [ ] Schema v3.1 applied successfully
- [ ] Seed data inserted (species, breeds, provinces, translations)
- [ ] Old pets data migrated (if applicable)
- [ ] Backend API updated (breed_id → breed_uuid, province_id → province_uuid)
- [ ] Frontend dropdowns working (species → breeds cascade)
- [ ] Translation system working (vi ↔ en)
- [ ] Pet creation works with UUIDs
- [ ] Pet listing shows correct breed/species/province names
- [ ] Search/filter by species/region works

---

## 🐛 Troubleshooting

### Issue: "breed_uuid not found in pets table"
```sql
-- Check if column exists
PRAGMA table_info(pets);

-- If missing, add it
ALTER TABLE pets ADD COLUMN breed_uuid TEXT;
ALTER TABLE pets ADD COLUMN province_uuid TEXT;
```

### Issue: "Cannot create pet - breed_uuid validation failed"
```javascript
// Make sure you're sending UUID, not name
❌ { breed: "Golden Retriever" }  // Wrong
✅ { breed_uuid: "breed-dog-009" } // Correct
```

### Issue: "Translations not loading"
```javascript
// Check if translations table exists
await fetch('/api/translations/vi').then(r => r.json());

// If empty, run seed-data.sql
wrangler d1 execute hipet-db --file=seed-data.sql
```

### Issue: "Dropdowns showing empty"
```javascript
// Check if species/breeds/provinces exist
SELECT COUNT(*) FROM species; -- Should be 8
SELECT COUNT(*) FROM breeds;  -- Should be 70+
SELECT COUNT(*) FROM provinces; -- Should be 63

// If 0, run seed-data.sql
```

---

## 📊 Data Integrity Checks

```sql
-- Check for orphaned pets (breed_uuid not in breeds table)
SELECT COUNT(*) 
FROM pets p
LEFT JOIN breeds b ON p.breed_uuid = b.uuid
WHERE b.uuid IS NULL;

-- Check for pets without species (via breed)
SELECT COUNT(*)
FROM pets p
JOIN breeds b ON p.breed_uuid = b.uuid
LEFT JOIN species s ON b.species_uuid = s.uuid
WHERE s.uuid IS NULL;

-- Verify translation coverage
SELECT language, COUNT(*) as count
FROM translations
GROUP BY language;
-- Should show: vi: 76, en: 76
```

---

## 🎉 Post-Migration

After successful migration:
1. ✅ Update API documentation
2. ✅ Test all CRUD operations
3. ✅ Update admin dashboard (if using old ID-based queries)
4. ✅ Clear frontend cache/localStorage
5. ✅ Monitor error logs for ID vs UUID issues

**Migration complete! Schema v3.1 is live** 🚀
