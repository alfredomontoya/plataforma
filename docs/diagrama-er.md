```mermaid
erDiagram
    area_user {
        CHAR id PK
        CHAR user_id FK
        CHAR area_id FK
        BOOLEAN activo
        DATE fecha_inicio
        DATE fecha_fin
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    areas {
        CHAR id PK
        VARCHAR(191) nombre
        TEXT descripcion
        TIMESTAMP created_at
        TIMESTAMP updated_at
        VARCHAR(32) sigla
        BOOLEAN estado
        CHAR areapadre_id FK
    }
    cache {
        VARCHAR key PK
        MEDIUMTEXT value
        BIGINT expiration
    }
    cache_locks {
        VARCHAR key PK
        VARCHAR owner
        BIGINT expiration
    }
    document_sequence_adjustments {
        CHAR id PK
        CHAR document_sequence_id FK
        CHAR area_id FK
        CHAR document_type_id FK
        UNSIGNEDSMALLINTEGER year
        INT previous_last_number
        INT new_last_number
        TEXT reason
        CHAR user_id FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    document_sequences {
        CHAR id PK
        CHAR area_id FK
        CHAR document_type_id FK
        UNSIGNEDSMALLINTEGER year
        INT last_number
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    documentos {
        CHAR id PK
        VARCHAR(80) nro
        CHAR document_type_id FK
        CHAR user_id FK
        CHAR area_id FK
        INT correlativo
        UNSIGNEDSMALLINTEGER year
        VARCHAR(500) referencia
        VARCHAR(191) origen
        VARCHAR(191) nombre_destino
        VARCHAR(191) area_destino
        TEXT observaciones
        BOOLEAN estado
        TEXT motivo_baja
        TIMESTAMP fecha_baja
        CHAR baja_user_id FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    empleado_puestos {
        CHAR id PK
        CHAR empleadoId FK
        CHAR puestoId FK
        DATE fechaInicio
        DATE fechaFin
        CHAR supervisorId FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    empleados {
        CHAR id PK
        CHAR tratamientoId FK
        VARCHAR(20) ci
        VARCHAR(100) nombre
        VARCHAR(100) apellidos
        DATE fechaNacimiento
        VARCHAR(30) telefono
        TEXT direccion
        VARCHAR(100) profesion
        ENUM estado
        CHAR creadoPorEmpleadoId FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    entrega_items {
        CHAR id PK
        VARCHAR(100) name
        VARCHAR(16) codigo
        BOOLEAN isActive
        INT sortOrder
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    entries {
        CHAR id PK
        CHAR userId FK
        CHAR serviceId FK
        DATETIME date
        VARCHAR(16) type
        INT quantity
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    failed_jobs {
        BIGINT id PK
        VARCHAR uuid
        TEXT connection
        TEXT queue
        LONGTEXT payload
        LONGTEXT exception
        TIMESTAMP failed_at
    }
    has_mongo_ids
    job_batches {
        VARCHAR id PK
        VARCHAR name
        INT total_jobs
        INT pending_jobs
        INT failed_jobs
        LONGTEXT failed_job_ids
        MEDIUMTEXT options
        INT cancelled_at
        INT created_at
        INT finished_at
    }
    jobs {
        BIGINT id PK
        VARCHAR queue
        LONGTEXT payload
        UNSIGNEDTINYINTEGER attempts
        INT reserved_at
        INT available_at
        INT created_at
    }
    personal_access_tokens {
        BIGINT id PK
        VARCHAR tokenable_type
        UUID tokenable_id
        TEXT name
        VARCHAR(64) token
        TEXT abilities
        TIMESTAMP last_used_at
        TIMESTAMP expires_at
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    puestos {
        CHAR id PK
        CHAR areaId FK
        VARCHAR(191) nombre
        UNSIGNEDTINYINTEGER nivel
        BOOLEAN esSupervisor
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    reports {
        CHAR id PK
        VARCHAR(50) nroCI
        VARCHAR(200) dirigidoA
        VARCHAR(200) puestoDirigidoA
        CHAR templateId FK
        VARCHAR(8) mode
        DATETIME periodStart
        DATETIME periodEnd
        VARCHAR(191) fileName
        TEXT filePath
        INT totalIngreso
        INT totalEntrega
        CHAR generatedById FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    selves
    service_entrega_items {
        CHAR serviceId PK, FK
        CHAR entregaItemId PK, FK
    }
    services {
        CHAR id PK
        VARCHAR(191) name
        VARCHAR(32) abreviation
        VARCHAR(32) codigo
        VARCHAR(16) type
        BOOLEAN isActive
        INT sortOrder
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    sessions {
        VARCHAR id PK
        CHAR user_id
        VARCHAR(45) ip_address
        TEXT user_agent
        LONGTEXT payload
        INT last_activity
    }
    templates {
        CHAR id PK
        VARCHAR(191) name
        VARCHAR(191) fileName
        TEXT filePath
        CHAR uploadedById FK
        BOOLEAN isDefault
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    tipo_documentos {
        CHAR id PK
        VARCHAR(191) nombre
        VARCHAR(32) sigla
        TEXT descripcion
        BOOLEAN estado
        TIMESTAMP created_at
        TIMESTAMP updated_at
        BOOLEAN es_predeterminado
    }
    tipo_registros {
        CHAR id PK
        VARCHAR(100) name
        VARCHAR(16) codigo
        BOOLEAN requiereItems
        BOOLEAN isActive
        INT sortOrder
        TIMESTAMP created_at
        TIMESTAMP updated_at
        BOOLEAN requiereTicket
    }
    tramite_registro_entrega_items {
        CHAR tramiteRegistroId PK, FK
        CHAR entregaItemId PK, FK
    }
    tramite_registros {
        CHAR id PK
        CHAR userId FK
        CHAR serviceId FK
        DATETIME date
        VARCHAR(30) placa
        VARCHAR(500) observaciones
        BOOLEAN activo
        TIMESTAMP created_at
        TIMESTAMP updated_at
        VARCHAR(8) ticket
        ENUM estado
        CHAR tipoRegistroId FK
    }
    tratamientos {
        CHAR id PK
        VARCHAR(50) nombre
        VARCHAR(10) abreviatura
        BOOLEAN activo
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    users {
        CHAR id PK
        VARCHAR(50) username
        VARCHAR password
        VARCHAR(191) email
        VARCHAR(32) role
        VARCHAR(100) firstName
        VARCHAR(100) lastName
        VARCHAR(100) paternalSurname
        VARCHAR(100) maternalSurname
        BOOLEAN isActive
        BOOLEAN canBackfill
        DATE canBackfillEnabledAt
        CHAR empleadoId FK
        CHAR creadoPorUsuarioId FK
        VARCHAR(100) remember_token
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }
    area_user }o--|| areas : "area"
    areas }o--o| areas : "areapadre_id"
    areas }o--o| selves : "padre"
    areas ||--o{ selves : "hijos"
    areas }o--o{ users : "usuarios"
    document_sequence_adjustments }o--|| areas : "area"
    document_sequence_adjustments }o--o| document_sequences : "sequence"
    document_sequence_adjustments }o--|| tipo_documentos : "tipoDocumento"
    document_sequence_adjustments }o--o| users : "user"
    document_sequences }o--|| areas : "area"
    document_sequences }o--|| tipo_documentos : "tipoDocumento"
    documentos }o--|| areas : "area"
    documentos }o--o| users : "bajaUser"
    documentos }o--|| tipo_documentos : "tipoDocumento"
    documentos }o--|| users : "user"
    empleado_puestos }o--|| puestos : "puesto"
    empleado_puestos }o--o| empleados : "supervisor"
    empleados }o--o| empleados : "creadoPorEmpleadoId"
    empleados }o--o| selves : "creadoPor"
    empleados ||--o| empleado_puestos : "puestoActual"
    empleados ||--o| users : "usuario"
    empleados }o--o| tratamientos : "tratamiento"
    entrega_items }o--o{ services : "services"
    entrega_items }o--o{ tramite_registros : "tramiteRegistros"
    entries }o--|| services : "service"
    entries }o--|| users : "user"
    puestos }o--|| areas : "area"
    reports }o--|| users : "generatedBy"
    reports }o--|| templates : "template"
    service_entrega_items }o--|| entrega_items : "entregaItemId"
    service_entrega_items }o--|| services : "serviceId"
    templates }o--|| users : "uploadedBy"
    tramite_registro_entrega_items }o--|| entrega_items : "entregaItemId"
    tramite_registro_entrega_items }o--|| tramite_registros : "tramiteRegistroId"
    tramite_registros }o--|| services : "service"
    tramite_registros }o--o| tipo_registros : "tipoRegistro"
    tramite_registros }o--|| users : "user"
    users }o--o| selves : "creadoPorUsuario"
    users }o--o| users : "creadoPorUsuarioId"
    users ||--o| area_user : "areaActiva"
```
