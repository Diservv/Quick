export const salesSectionIds = (req) => {
  const sectionIds = req.user.sections.map((section) => section.id);
  const selectedSectionId = req.headers['x-section-id'];
  return selectedSectionId
    ? sectionIds.filter((sectionId) => sectionId === String(selectedSectionId))
    : sectionIds;
};
