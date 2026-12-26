window.RailEase = {
    getTodayString() {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    },

    formatTime(timeStr) {
        if (!timeStr) return '--:--';
        const parts = String(timeStr).split(':');
        if (parts.length < 2) return timeStr;
        const hours = Number(parts[0]);
        const minutes = parts[1];
        const period = hours >= 12 ? 'PM' : 'AM';
        const hour12 = hours % 12 === 0 ? 12 : hours % 12;
        return `${String(hour12).padStart(2, '0')}:${minutes} ${period}`;
    },

    formatDate(dateStr) {
        if (!dateStr) return '';
        const [year, month, day] = dateStr.split('-').map(Number);
        const date = new Date(year, month - 1, day);
        return date.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    },

    formatCurrency(amount) {
        const num = Number(amount);
        return Number.isNaN(num) ? '₹0.00' : `₹${num.toFixed(2)}`;
    },

    showAlert(element, message, type = 'error') {
        if (!element) return;
        element.textContent = message;
        element.className = `alert alert-${type}`;
        element.classList.remove('hidden');
    },

    hideAlert(element) {
        if (!element) return;
        element.classList.add('hidden');
        element.textContent = '';
    },

    async loadStations(datalistId) {
        const datalist = document.getElementById(datalistId);
        if (!datalist) return;
        try {
            const res = await fetch('/api/trains/stations');
            if (!res.ok) return;
            const data = await res.json();
            datalist.innerHTML = '';
            (data.stations || []).forEach((station) => {
                const option = document.createElement('option');
                option.value = station;
                datalist.appendChild(option);
            });
        } catch (err) {
            // Silently ignore if server is unreachable; user can still type station names
        }
    },

    setupSearchForm({ formId, errorId, fromId, toId, dateId, swapId }) {
        const form = document.getElementById(formId);
        if (!form) return;

        const fromInput = document.getElementById(fromId);
        const toInput = document.getElementById(toId);
        const dateInput = document.getElementById(dateId);
        const swapBtn = document.getElementById(swapId);
        const errorEl = document.getElementById(errorId);

        const today = this.getTodayString();
        dateInput.min = today;
        if (!dateInput.value) {
            dateInput.value = today;
        }

        if (swapBtn) {
            swapBtn.addEventListener('click', () => {
                const temp = fromInput.value;
                fromInput.value = toInput.value;
                toInput.value = temp;
            });
        }

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.hideAlert(errorEl);

            const source = fromInput.value.trim();
            const destination = toInput.value.trim();
            const date = dateInput.value;

            if (!source || !destination || !date) {
                this.showAlert(errorEl, 'Please fill in source station, destination station, and journey date.');
                return;
            }
            if (source.toLowerCase() === destination.toLowerCase()) {
                this.showAlert(errorEl, 'Source and destination stations cannot be the same.');
                return;
            }
            if (date < today) {
                this.showAlert(errorEl, 'Journey date cannot be in the past.');
                return;
            }

            const params = new URLSearchParams({ source, destination, date });
            window.location.href = `search.html?${params.toString()}`;
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    RailEase.loadStations('station-list');

    // Home page search setup
    const homeForm = document.getElementById('home-search-form');
    if (homeForm) {
        RailEase.setupSearchForm({
            formId: 'home-search-form',
            errorId: 'home-error',
            fromId: 'from-station',
            toId: 'to-station',
            dateId: 'journey-date',
            swapId: 'swap-stations'
        });

        document.querySelectorAll('.route-chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                document.getElementById('from-station').value = chip.dataset.from;
                document.getElementById('to-station').value = chip.dataset.to;
                const dateEl = document.getElementById('journey-date');
                if (!dateEl.value) {
                    dateEl.value = RailEase.getTodayString();
                }
                homeForm.requestSubmit();
            });
        });
    }
});
