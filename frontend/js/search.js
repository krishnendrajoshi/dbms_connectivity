document.addEventListener('DOMContentLoaded', async () => {
    RailEase.setupSearchForm({
        formId: 'results-search-form',
        errorId: 'search-error',
        fromId: 'from-station',
        toId: 'to-station',
        dateId: 'journey-date',
        swapId: 'swap-stations'
    });

    const params = new URLSearchParams(window.location.search);
    const source = (params.get('source') || '').trim();
    const destination = (params.get('destination') || '').trim();
    const date = (params.get('date') || '').trim();

    const fromInput = document.getElementById('from-station');
    const toInput = document.getElementById('to-station');
    const dateInput = document.getElementById('journey-date');
    const errorEl = document.getElementById('search-error');
    const metaEl = document.getElementById('results-meta');
    const headingEl = document.getElementById('results-heading');
    const countEl = document.getElementById('results-count');
    const container = document.getElementById('results-container');

    if (source) fromInput.value = source;
    if (destination) toInput.value = destination;
    if (date) dateInput.value = date;

    if (!source || !destination || !date) {
        container.innerHTML = `
            <div class="card" style="text-align: center; padding: 36px 24px;">
                <h3 style="margin-bottom: 8px;">Ready to Search</h3>
                <p style="color: var(--text-muted);">Enter your source station, destination station, and journey date above to view available trains.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="card" style="text-align: center; padding: 30px;">
            <p style="color: var(--text-muted);">Searching trains from ${source} to ${destination}...</p>
        </div>
    `;

    try {
        const query = new URLSearchParams({ source, destination, date });
        const res = await fetch(`/api/trains/search?${query.toString()}`);
        const data = await res.json();

        if (!res.ok) {
            container.innerHTML = '';
            RailEase.showAlert(errorEl, data.error || 'Failed to search trains.');
            return;
        }

        metaEl.classList.remove('hidden');
        headingEl.textContent = `${data.source} \u2192 ${data.destination} (${RailEase.formatDate(data.date)})`;
        countEl.textContent = `${data.count} ${data.count === 1 ? 'train' : 'trains'} found`;

        if (!data.trains || data.trains.length === 0) {
            container.innerHTML = `
                <div class="card" style="text-align: center; padding: 38px 24px;">
                    <h3 style="margin-bottom: 8px;">No Trains Available</h3>
                    <p style="color: var(--text-muted); margin-bottom: 16px;">
                        No direct trains were found from <strong>${escapeHtml(source)}</strong> to <strong>${escapeHtml(destination)}</strong>.
                    </p>
                    <a href="index.html" class="btn btn-secondary">Back to Home</a>
                </div>
            `;
            return;
        }

        container.innerHTML = data.trains.map((train) => {
            const available = Number(train.available_seats);
            const hasSeats = available > 0;
            const bookUrl = `passenger.html?trainId=${encodeURIComponent(train.train_id)}&date=${encodeURIComponent(date)}`;

            return `
                <div class="train-card">
                    <div>
                        <span class="train-number">#${escapeHtml(train.train_number)}</span>
                        <div class="train-name">${escapeHtml(train.train_name)}</div>
                    </div>

                    <div class="train-route">
                        <div class="station-block">
                            <div class="station-time">${RailEase.formatTime(train.departure_time)}</div>
                            <div class="station-name">${escapeHtml(train.source)}</div>
                        </div>
                        <div class="route-arrow">&rarr;</div>
                        <div class="station-block">
                            <div class="station-time">${RailEase.formatTime(train.arrival_time)}</div>
                            <div class="station-name">${escapeHtml(train.destination)}</div>
                        </div>
                    </div>

                    <div class="train-meta">
                        <div class="train-fare">${RailEase.formatCurrency(train.fare)}</div>
                        <div class="seats-available ${hasSeats ? '' : 'seats-none'}">
                            ${hasSeats ? `${available} seats available` : 'Sold Out'}
                        </div>
                    </div>

                    <div>
                        ${hasSeats
                            ? `<a href="${bookUrl}" class="btn btn-primary">Book Now</a>`
                            : `<button type="button" class="btn btn-primary" disabled>Sold Out</button>`
                        }
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        container.innerHTML = '';
        RailEase.showAlert(errorEl, 'Unable to connect to the server. Please ensure the backend and MySQL are running.');
    }
});

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = String(value ?? '');
    return div.innerHTML;
}
