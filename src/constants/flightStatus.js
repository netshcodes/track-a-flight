export const FLIGHT_STATUS = {
  ON_TIME:   'ON TIME',
  EN_ROUTE:  'EN ROUTE',
  ON_GROUND: 'ON GROUND',
  SCHEDULED: 'SCHEDULED',
  LANDED:    'LANDED',
  DELAYED:   'DELAYED',
};

/**
 * Visual grouping for a status. Components map these to their own styling — the panel,
 * navbar and mobile sheet each style the same three kinds differently.
 */
export const STATUS_KIND = {
  GOOD:    'good',    // on time / en route
  WARNING: 'warning', // on ground
  BAD:     'bad',     // delayed / anything else
};
