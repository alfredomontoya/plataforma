<?php

namespace App\Providers;

use App\Models\Documento;
use App\Policies\DocumentoPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AuthServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::policy(Documento::class, DocumentoPolicy::class);
    }
}
