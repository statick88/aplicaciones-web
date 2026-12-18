for (const fin of document.querySelectorAll('[data-fecha-fin]')) {
    const inicio = fin.form?.querySelector('[data-fecha-inicio]');
    if (!inicio) continue;
    const validate = () => {
        fin.min = inicio.value;
        fin.setCustomValidity(inicio.value && fin.value && fin.value < inicio.value
            ? 'La fecha de finalización debe ser igual o posterior a la fecha de inicio.' : '');
    };
    inicio.addEventListener('input', validate);
    fin.addEventListener('input', validate);
    fin.form.addEventListener('submit', event => {
        validate();
        if (!fin.reportValidity()) event.preventDefault();
    });
    validate();
}
