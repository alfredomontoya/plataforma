<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Dominio de correo institucional
    |--------------------------------------------------------------------------
    |
    | Se usa para autocompletar el correo en el alta de usuarios y para
    | mostrar el sufijo sugerido en el formulario. El correo sigue siendo
    | editable por el administrador.
    |
    */

    'email_domain' => env('USER_EMAIL_DOMAIN', 'plataforma.com'),

];
