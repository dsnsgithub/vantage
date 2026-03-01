# Follow-Up Feature Implementations

Additions and deviations from the initial PRD that were introduced during development.

---

## 1. Cinematic Drone-Pan Landing Background

Replaced the PRD's static "dark, sleek background" on the landing page with a live, non-interactive Mapbox map that continuously pans forward like a slow aerial drone shot. The camera starts at Irvine coordinates with a steep pitch and bearing, and the view creeps forward with a pan speed of some degrees per millisecond. Labels, POIs, transit markers, and pedestrian roads are all stripped on the Mapbox Standard basemap. A multi-stop gradient overlay sits on top so the Vantage branding and chat input float cleanly above the moving city. The Mapbox logo and attribution are hidden with injected CSS. The defaults to dawn for a warm golden tone on the buildings.


---

## 3. Drone Loading State


Instead of only showing a status bar during agentic processing (as the PRD described), the loading state fills the entire map area with a second city scene instance configured for Irvine's center pretty much like the landing page view. A semi-transparent gradient that softens the aerial view. This gives the user something visually engaging while the agent works through its 6-tool pipeline.

either that or a globe animation with satelite scanning animations. 

---

## 4. 3D Terrain with DEM Exaggeration

The PRD specified a Mapbox dark-style map. The implementation uses standard mapbox with  light preset to day and enables 3D terrain by adding a raster dam source from mapbox with exaggeration. The map initializes at pitch and bearing for a tilted perspective view. 3D building objects are enabled via show 3d objects. Navigation controls are added without the compass.

---

## 5. Staggered Content Reveal

The landing page content enters with three staggered Framer Motion blocks. Each with increasing delays:

The parent landing container exits with a delay, creating a subtle zoom-out-and-fade when transitioning to split view.

---

Thought dump: more additional features and functionalities we want to see in the app but no concrete idea.

List of additional features to build on top of what we prolly didnt mention in PRD:

better loading screen after a prompt. we already have the new map animation pending, but we want another indicator to tell the user what is happening like what are the tool calls trying to achieve.
clickable fields in scoring breakdown pane that highlight amenities and use mapbox paths to show travel distance and travel time (potentially). like for example, we choose a property to look at, and the reasoning model determines that based on the prompt, the user values school and public transit, initially the map should highlight schools, bus stops, trains or other accessible public transit in the area showing paths using mapbox or something else. but we still want the functionality where if they go to one of the specific fields for example like walkability, it will highlight walkable paths to things like the school or public transport. we also want to use a 3d map initially and 2d on zoomout. is there a way to highlight a singular building in both 3d and 2d view in mapbox, that would be cool to hihglight amenities and property candidates instead of simple dots.

we should also integrate a view listing popover with essentially everything on a regular zillow listing. like price, pictures of the home, streetview, and home information