(() => {
  const filters = document.querySelector("[data-music-filters]");
  const entries = [...document.querySelectorAll("[data-music-entry]")];

  if (!filters || entries.length === 0) return;

  const allButton = filters.querySelector("[data-filter-all]");
  const optionButtons = [...filters.querySelectorAll("[data-filter-option]")];
  const filterGroups = [...filters.querySelectorAll("[data-filter-group]")];
  const count = document.querySelector("[data-filter-count]");
  const emptyState = document.querySelector("[data-music-empty]");
  const selectedTags = new Set();

  const updateEntries = () => {
    let visibleCount = 0;

    entries.forEach((entry) => {
      const tags = JSON.parse(entry.dataset.tags || "[]").map((tag) => tag.toLowerCase());
      const matches = selectedTags.size === 0 || [...selectedTags].some((tag) => tags.includes(tag));
      entry.hidden = !matches;
      if (matches) visibleCount += 1;
    });

    allButton.setAttribute("aria-pressed", String(selectedTags.size === 0));
    optionButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(selectedTags.has(button.dataset.filterTag.toLowerCase())));
    });
    filterGroups.forEach((group) => {
      const hasSelection = [...group.querySelectorAll("[data-filter-option]")]
        .some((button) => selectedTags.has(button.dataset.filterTag.toLowerCase()));
      group.classList.toggle("has-selection", hasSelection);
    });

    count.textContent = visibleCount === entries.length
      ? `${entries.length} items`
      : `${visibleCount} of ${entries.length} items`;
    if (emptyState) emptyState.hidden = visibleCount > 0;
  };

  allButton.addEventListener("click", () => {
    selectedTags.clear();
    updateEntries();
  });

  optionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const tag = button.dataset.filterTag.toLowerCase();
      if (selectedTags.has(tag)) selectedTags.delete(tag);
      else selectedTags.add(tag);
      updateEntries();
    });
  });

  filters.hidden = false;
  updateEntries();
})();
