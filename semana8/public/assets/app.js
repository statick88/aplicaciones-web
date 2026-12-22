$(() => {
  let entity = 'producto', categories = [], products = [];
  const isProduct = () => entity === 'producto';
  const $form = () => $('#' + entity);
  const title = editing => isProduct() ? (editing ? 'Editar producto' : 'Nuevo producto') : (editing ? 'Editar categoría' : 'Nueva categoría');
  const errorText = xhr => xhr.responseJSON?.error || 'Error de comunicación';
  const notice = (text, error = false) => $('#mensaje').text(text).toggleClass('error', error);
  function clearErrors() {
    $form().find('.field-error').remove();
    $form().find('[aria-invalid]').removeAttr('aria-invalid aria-describedby');
  }
  function errors(messages) {
    clearErrors();
    $form().find('[name]').each(function () {
      if (!messages[this.name]) return;
      const id = this.id + '-error';
      $(this).attr({'aria-invalid':'true','aria-describedby':id}).after($('<small>').attr('id',id).addClass('field-error').text(messages[this.name]));
    });
    $form().find('[aria-invalid]').first().trigger('focus');
  }
  function reset() {
    $form()[0].reset(); $form().find('[name=id]').val('');
    $form().find('.cancelar').prop('hidden',true);
    $('#titulo-form').text(title(false)); clearErrors();
  }
  function draw() {
    const product = isProduct(), records = product ? products : categories;
    const headers = product ? ['Código','Nombre','Precio','Categoría','Estado','Acciones'] : ['ID','Nombre','Acciones'];
    $('#columnas').empty().append(headers.map(h => $('<th>').attr('scope','col').text(h)[0]));
    const $body = $(product ? '#productos' : '#categorias').empty();
    for (const record of records) {
      const values = product ? [record.codigo,record.nombre,record.precio,record.categoria.nombre,record.activo ? 'Activo' : 'Inactivo'] : [record.id,record.nombre];
      const $row = $('<tr>').data('id',record.id).appendTo($body);
      values.forEach(v => $('<td>').text(v).appendTo($row));
      const $actions = $('<div>').addClass('row').appendTo($('<td>').appendTo($row));
      for (const label of ['Editar','Eliminar']) $('<button>').addClass(label.toLowerCase()).text(label).appendTo($actions);
    }
    $('#carga').text(records.length ? '' : (product ? 'No hay productos.' : 'No hay categorías.'));
  }
  function options(selector, placeholder) {
    const $select = $(selector), previous = $select.val();
    $select.empty().append(new Option(placeholder,''));
    categories.forEach(c => $select.append(new Option(c.nombre,c.id)));
    if (categories.some(c => String(c.id) === previous)) $select.val(previous);
  }
  function loadError(xhr) { $('#carga').text(errorText(xhr)); $('#reintentar').prop('hidden',false); }
  function loadProducts() {
    const categoria = $('#filtro').val();
    $('#carga').text('Cargando…');
    $.getJSON('api/productos.php',categoria ? {categoria} : {}).done(resp => { products = resp.datos; draw(); }).fail(loadError);
  }
  function refresh() {
    $('#reintentar').prop('hidden',true); $('#carga').text('Cargando…');
    $.getJSON('api/categorias.php').done(resp => {
      categories = resp.datos;
      options('#categoria_id','Seleccione una categoría'); options('#filtro','Todas las categorías');
      loadProducts();
    }).fail(loadError);
  }
  // Serialize interactions while a read/write (including its dependent refresh) is in flight.
  $(document).on('ajaxStart',() => $('button,#filtro').prop('disabled',true))
    .on('ajaxStop',() => $('button,#filtro').prop('disabled',false));
  $('nav button').on('click',function () {
    if (this.id === 'tab-' + entity) return;
    reset(); entity = this.id.slice(4);
    $('nav button').attr('aria-pressed','false'); $(this).attr('aria-pressed','true');
    $('form').prop('hidden',true); $form().prop('hidden',false);
    $('#filtro-label,#productos').prop('hidden',!isProduct()); $('#categorias').prop('hidden',isProduct());
    $('#titulo-form').text(title(false)); $('#directorio').text($(this).text()); notice(''); draw();
    if (!$('#reintentar').prop('hidden')) refresh();
  });
  $('#filtro').on('change',loadProducts); $('#reintentar').on('click',refresh);
  $('.cancelar').on('click',() => { reset(); notice(''); $form().find('input:visible').first().trigger('focus'); });
  $('tbody').on('click','button',function () {
    const id = $(this).closest('tr').data('id');
    if ($(this).hasClass('editar')) {
      $.getJSON(`api/${entity}.php`,{id}).done(record => {
        clearErrors(); notice('');
        $form().find('[name]').each(function () {
          if (this.type === 'checkbox') $(this).prop('checked',record.activo === 1);
          else $(this).val(record[this.name]);
        });
        $('#titulo-form').text(title(true)); $form().find('.cancelar').prop('hidden',false);
        $form().find('input:visible').first().trigger('focus');
      }).fail(xhr => notice(errorText(xhr),true));
    } else if (window.confirm(isProduct() ? '¿Eliminar este producto?' : '¿Eliminar esta categoría?')) {
      $.ajax({url:`api/eliminar_${entity}.php`,method:'POST',data:{id},dataType:'json'}).done(resp => {
        if ($form().find('[name=id]').val() === String(id)) reset();
        notice(resp.mensaje); refresh();
      }).fail(xhr => notice(errorText(xhr),true));
    }
  });
  $('form').on('submit',function (event) {
    event.preventDefault(); if ($.active) return;
    const $form = $(this), fields = this.elements, invalid = {};
    clearErrors(); notice('');
    if (isProduct()) {
      if (!/^[A-Z0-9-]{3,20}$/i.test(fields.codigo.value.trim())) invalid.codigo = 'Código de 3 a 20 caracteres';
      const precio = fields.precio.value.trim();
      if (!precio || !Number.isFinite(Number(precio)) || Number(precio) < 0) invalid.precio = 'Precio mayor o igual a 0';
      if (!fields.categoria_id.value) invalid.categoria_id = 'Seleccione una categoría';
    }
    if (Array.from(fields.nombre.value.trim()).length < (isProduct() ? 2 : 1)) invalid.nombre = isProduct() ? 'Ingrese el nombre' : 'Nombre obligatorio';
    if (Object.keys(invalid).length) { errors(invalid); return; }
    const editing = !!fields.id.value, route = editing ? 'actualizar' : 'guardar';
    const $save = $form.find('[type=submit]').text('Guardando...');
    $.ajax({url:`api/${route}_${entity}.php`,method:'POST',data:$form.serialize(),dataType:'json'}).done(resp => {
      reset(); notice(editing ? resp.mensaje : `${isProduct() ? 'Producto guardado' : 'Categoría guardada'} (id ${resp.id})`); refresh();
    }).fail(xhr => {
      if (xhr.status === 422 && xhr.responseJSON?.errores) errors(xhr.responseJSON.errores);
      else notice(errorText(xhr),true);
    }).always(() => $save.text('Guardar'));
  });
  refresh();
});
