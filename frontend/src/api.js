export async function fetchEstates(filters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (key === "savedOnly" || key === "savedIds") return;
    if (value !== "" && value !== null && value !== undefined) params.set(key, value);
  });

  const response = await fetch(`/api/estates?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Layanan pencarian merespons dengan status ${response.status}.`);
  }

  return response.json();
}

export async function fetchEstate(id) {
  const response = await fetch(`/api/estates/${id}`);
  if (!response.ok) {
    throw new Error(`Detail hunian tidak dapat dimuat (status ${response.status}).`);
  }

  return response.json();
}
