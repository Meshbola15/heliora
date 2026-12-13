/* The customer, their sites and the people who use Heliora. Fictional, but
   kept consistent across every screen. All operational figures elsewhere
   describe Westgate Depot. */

export const PRODUCT = { name: 'Heliora', edition: 'Operations', version: '4.12.0' }

export const ORG = {
  name: 'Northvale Cold Chain',
  short: 'Northvale',
  plan: 'Enterprise',
  accountManager: 'Mei Tanaka',
}

export type SiteStatus = 'live' | 'commissioning' | 'planned'
export type Site = {
  id: string
  name: string
  code: string
  city: string
  capacity: string
  status: SiteStatus
  note: string
}

export const SITES: Site[] = [
  { id: 'wgd', name: 'Westgate Depot', code: 'NV-WGD', city: 'Westgate Industrial Park, Unit 4', capacity: '120 kWp · 200 kWh', status: 'live', note: 'Live since 14 Mar 2022' },
  { id: 'efx', name: 'Eastfield Cross-dock', code: 'NV-EFX', city: 'Eastfield Logistics Hub', capacity: '86 kWp · 100 kWh', status: 'commissioning', note: 'Inverters energised 9 Dec. First data expected 14 Jan 2027.' },
  { id: 'phw', name: 'Port Hale Warehouse', code: 'NV-PHW', city: 'Port Hale, Berth Road', capacity: '240 kWp planned', status: 'planned', note: 'Structural survey booked for Feb 2027.' },
]

export type Person = {
  id: string
  name: string
  initials: string
  title: string
  email: string
  access: 'Owner' | 'Editor' | 'Viewer'
  last: string
  tone: 'night' | 'ember' | 'cell' | 'grid'
}

export const PEOPLE: Person[] = [
  { id: 'ao', name: 'Amara Okafor', initials: 'AO', title: 'Site manager', email: 'amara.okafor@northvale.co', access: 'Owner', last: 'Now', tone: 'night' },
  { id: 'dr', name: 'Daniel Reyes', initials: 'DR', title: 'Operations lead', email: 'daniel.reyes@northvale.co', access: 'Editor', last: '2 h ago', tone: 'ember' },
  { id: 'lv', name: 'Lena Vogt', initials: 'LV', title: 'Finance controller', email: 'lena.vogt@northvale.co', access: 'Viewer', last: 'Yesterday', tone: 'cell' },
  { id: 'tk', name: 'Tomás Keane', initials: 'TK', title: 'Facilities engineer', email: 'tomas.keane@northvale.co', access: 'Editor', last: '3 d ago', tone: 'grid' },
]

export const ME = PEOPLE[0]

/** Field-service partner who does cleaning and repairs. */
export const CONTRACTOR = { company: 'Clearfield Solar Services', tech: 'Kwame Asante', phone: '+1 (555) 014-2290', sla: 'Next business day' }

/** The moment the dashboard's data describes. Everything is "as of" this. */
export const SITE_NOW = { label: 'Sat 12 Dec 2026', time: '13:40', tz: 'Site time', iso: '2026-12-12T13:40' }

export const HARDWARE = {
  modules: '300 × Longmere LM-400 (400 W)',
  strings: '12 strings × 25 modules',
  inverters: '4 × Tavrin TX-30 (30 kW)',
  battery: '4 × Strata S50 (50 kWh) in 2 racks',
  meter: 'Revenue-grade bidirectional, utility ID 0441-7762',
  utility: 'Coastline Power',
  commissioned: '14 Mar 2022',
}
