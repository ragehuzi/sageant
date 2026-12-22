using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;

namespace SageantWebApi.Controllers
{
    // images (logos, photos, product images) kept in the image_files table
    [ApiController]
    [Route("api/sageant/files")]
    public class FilesController : ControllerBase
    {
        private readonly AppDbContext _db;

        public FilesController(AppDbContext db)
        {
            _db = db;
        }

        // GET api/sageant/files/{id}
        // open on purpose: image tags cannot send a token; the random id is the secret
        [AllowAnonymous]
        [HttpGet("{id:guid}")]
        public async Task<IActionResult> Get(Guid id)
        {
            var file = await _db.Database
                .SqlQuery<FileRow>($"SELECT content_type AS \"ContentType\", data AS \"Data\" FROM image_files WHERE file_id = {id}")
                .FirstOrDefaultAsync();
            if (file is null)
                return NotFound();

            // a new upload always gets a new id, so the browser can keep this for a year
            Response.Headers.CacheControl = "public, max-age=31536000, immutable";
            return File(file.Data, file.ContentType);
        }

        // used by the other controllers: saves the file and returns its id as text (the storage key)
        internal static async Task<string> Save(AppDbContext db, IFormFile file)
        {
            using var stream = new MemoryStream();
            await file.CopyToAsync(stream);

            var id = Guid.NewGuid();
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO image_files (file_id, content_type, data) VALUES ({id}, {file.ContentType}, {stream.ToArray()})");
            return id.ToString();
        }

        // removes a file; a failure is ignored (the owner row is already saved)
        internal static async Task Delete(AppDbContext db, string? key)
        {
            if (!Guid.TryParse(key, out var id))
                return;

            try
            {
                await db.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM image_files WHERE file_id = {id}");
            }
            catch
            {
                // an unused file row is harmless
            }
        }

        // link for the browser; keys that are not a file id (old Azure paths) have no link
        internal static string? LinkFor(string? key) =>
            Guid.TryParse(key, out var id) ? $"/api/sageant/files/{id}" : null;
    }

    public record FileRow(string ContentType, byte[] Data);
}
