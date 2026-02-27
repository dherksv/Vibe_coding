export const fetchRoutes = async (start, dest) => {
    // Use OSRM public demo server to get alternatives
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${dest.lng},${dest.lat}?alternatives=true&overview=full&geometries=geojson`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.code === 'Ok') {
            return data.routes.map((route, index) => ({
                id: index,
                distance: route.distance,
                duration: route.duration,
                geometry: route.geometry.coordinates.map(coord => [coord[1], coord[0]]) // Convert to [lat, lng]
            }));
        }
    } catch (error) {
        console.error("Routing error:", error);
    }

    // Fallback: simple straight line if API fails
    return [{
        id: 0,
        distance: 0,
        duration: 0,
        geometry: [[start.lat, start.lng], [dest.lat, dest.lng]]
    }];
};
